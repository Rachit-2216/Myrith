export const intakeLimits = Object.freeze({ inputBytes:16*1024*1024, expandedBytes:64*1024*1024, archiveEntries:256, expansionRatio:100, memoryBytes:128*1024*1024, deadlineMs:5000 });
/** Intake validation, not a parser or an OS security sandbox. No execution,
 * extraction, temporary plaintext write or network transport occurs here. */
export function inspectUntrustedInput(name:string,bytes:Buffer,signal?:AbortSignal) {
  if(signal?.aborted)throw new Error("Intake cancelled");
  // Reject ASCII control bytes in untrusted input.
  // eslint-disable-next-line no-control-regex
  if(typeof name!=="string" || !name.length || name.length>128 || /[\\/:\x00-\x1f\x7f]/.test(name) || name.startsWith(".") || name.endsWith(".") || name.endsWith(" "))throw new Error("Invalid file name");
  if(!Buffer.isBuffer(bytes) || bytes.length===0 || bytes.length>intakeLimits.inputBytes)throw new Error("Input size limit exceeded");
  const extension=name.split(".").at(-1)?.toLowerCase();
  let kind:"pdf"|"csv"|"xlsx";
  const pdf=bytes.subarray(0,5).toString("ascii")==="%PDF-";
  const zip=bytes.length>=4 && bytes.readUInt32LE(0)===0x04034b50;
  if(extension==="pdf" && pdf)kind="pdf";
  else if(extension==="xlsx" && zip)kind="xlsx";
  else if(extension==="csv" && !pdf && !zip && !bytes.includes(0) && bytes.subarray(0,2).toString("ascii")!=="MZ") {
    try { new TextDecoder("utf-8",{fatal:true}).decode(bytes); } catch {throw new Error("Invalid text encoding");}
    kind="csv";
  } else throw new Error("File type and content do not match");
  if(signal?.aborted)throw new Error("Intake cancelled");
  return Object.freeze({ classification:"RESTRICTED" as const, kind, name, bytes:bytes.length, limits:intakeLimits, trusted:false as const });
}
