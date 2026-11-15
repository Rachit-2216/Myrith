import { randomUUID } from "node:crypto";
import { chmod, lstat, mkdir, open, rename, unlink } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const execute=promisify(execFile);
// Fixed application-owned ACL routine. The directory arrives only as data in a
// child environment variable; no paths or model/user text become PowerShell code.
const windowsAclScript=`
$ErrorActionPreference='Stop'
$directory=$env:MYRITH_PERMISSION_DIRECTORY
$user=[Security.Principal.WindowsIdentity]::GetCurrent().User
$system=[Security.Principal.SecurityIdentifier]::new('S-1-5-18')
$acl=[Security.AccessControl.DirectorySecurity]::new()
$acl.SetAccessRuleProtection($true,$false)
$acl.SetOwner($user)
foreach($identity in @($user,$system)) {
  $rule=[Security.AccessControl.FileSystemAccessRule]::new($identity,[Security.AccessControl.FileSystemRights]::FullControl,[Security.AccessControl.InheritanceFlags]'ContainerInherit,ObjectInherit',[Security.AccessControl.PropagationFlags]::None,[Security.AccessControl.AccessControlType]::Allow)
  $acl.AddAccessRule($rule)
}
[IO.Directory]::SetAccessControl($directory,$acl)
$actual=[IO.Directory]::GetAccessControl($directory)
if(-not $actual.AreAccessRulesProtected){throw 'Storage ACL inheritance is not protected'}
$rules=$actual.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])
if($rules.Count -ne 2){throw 'Unexpected storage ACL entries'}
foreach($rule in $rules){
 if($rule.IdentityReference.Value -notin @($user.Value,$system.Value) -or $rule.AccessControlType -ne 'Allow' -or $rule.FileSystemRights -ne [Security.AccessControl.FileSystemRights]::FullControl){throw 'Unsafe storage ACL'}
}
`;
export async function privateDirectory(path:string) {
  await mkdir(path,{recursive:true,mode:0o700});
  const stat=await lstat(path);if(!stat.isDirectory() || stat.isSymbolicLink())throw new Error("Unsafe storage directory");
  if(process.platform!=="win32"){await chmod(path,0o700);return;}
  const systemRoot=process.env.SystemRoot;if(!systemRoot)throw new Error("Storage permission service unavailable");
  await execute(join(systemRoot,"System32","WindowsPowerShell","v1.0","powershell.exe"),["-NoProfile","-NonInteractive","-EncodedCommand",Buffer.from(windowsAclScript,"utf16le").toString("base64")],{
    windowsHide:true,timeout:10000,maxBuffer:8192,env:{...process.env,MYRITH_PERMISSION_DIRECTORY:path},
  });
}
export async function readBounded(path:string,maximum:number):Promise<Buffer> {
  const stat=await lstat(path);if(stat.isSymbolicLink() || !stat.isFile() || stat.size>maximum)throw new Error("Invalid storage file");
  const handle=await open(path,"r");
  try {
    const actual=await handle.stat();if(actual.size>maximum || !actual.isFile())throw new Error("Storage file exceeds limit");
    const bytes=Buffer.alloc(actual.size);let offset=0;
    while(offset<bytes.length){const result=await handle.read(bytes,offset,bytes.length-offset,offset);if(!result.bytesRead)throw new Error("Storage file changed");offset+=result.bytesRead;}
    if((await handle.stat()).size!==bytes.length)throw new Error("Storage file changed");return bytes;
  }finally{await handle.close();}
}
/** Same-directory durable staging. Test failpoints are injected by trusted
 * callers only; no renderer path or failpoint is accepted over IPC. */
export async function atomicWrite(path:string,bytes:Buffer,beforeCommit?:()=>void|Promise<void>) {
  try {if((await lstat(path)).isSymbolicLink())throw new Error("Unsafe destination");}catch(error){if((error as NodeJS.ErrnoException).code!=="ENOENT")throw error;}
  const temporary=join(dirname(path),`.${basename(path)}.${randomUUID()}.tmp`);
  const handle=await open(temporary,"wx",0o600);
  try {await handle.writeFile(bytes);await handle.sync();}catch(error){await handle.close();await unlink(temporary).catch(()=>undefined);throw error;}
  await handle.close();
  try {
    await beforeCommit?.();await rename(temporary,path);
    // Directory fsync is not supported by the Windows filesystem API here.
    if(process.platform!=="win32"){const directory=await open(dirname(path),"r");try{await directory.sync();}finally{await directory.close();}}
  }catch(error){await unlink(temporary).catch(()=>undefined);throw error;}
}
