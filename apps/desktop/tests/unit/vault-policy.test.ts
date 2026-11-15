import { describe, expect, it } from "vitest";
import { EgressPolicy, classifyRecord } from "../../src/main/vault/privacy";
import { inspectUntrustedInput } from "../../src/main/vault/intake";
describe("trusted privacy and future file intake",()=>{
  it("denies every unverified destination including localhost before transport sees private bytes",async()=>{
    let transported=false;const policy=new EgressPolicy(()=>undefined, async()=>{transported=true;});
    for(const destination of ["https://api.openai.com","http://127.0.0.1:11434","https://research.example"]){
      await expect(policy.send({purpose:"ai",recipient:"unverified",destination,datum:classifyRecord("PRIVATE_FINANCIAL","SYNTHETIC_PRIVATE_EGRESS_CANARY")})).rejects.toThrow("NETWORK_POLICY_DENIED");
    }
    expect(transported).toBe(false);
  });
  it("bounds and classifies untrusted files without processing or uploading them",()=>{
    const result=inspectUntrustedInput("synthetic.pdf",Buffer.from("%PDF-1.7 synthetic untrusted bytes"));
    expect(result.classification).toBe("RESTRICTED");expect(result.kind).toBe("pdf");
    expect(()=>inspectUntrustedInput("bad.csv",Buffer.from("%PDF-1.7 disguised"))).toThrow();
    expect(()=>inspectUntrustedInput("secret.pdf:payload.exe",Buffer.from("%PDF-1.7"))).toThrow();
    expect(()=>inspectUntrustedInput("large.pdf",Buffer.alloc(16*1024*1024+1))).toThrow();
    const controller=new AbortController();controller.abort();expect(()=>inspectUntrustedInput("x.csv",Buffer.from("a,b"),controller.signal)).toThrow();
  });
  it("requires trusted PUBLIC provenance and an exact public-purpose destination grant",async()=>{
    const sent:string[]=[];const denied:string[]=[];const destination="https://research.example/public";
    const policy=new EgressPolicy(event=>denied.push(event),async(_url,body)=>{sent.push(body);},[{purpose:"research",recipient:"reviewed",destination}]);
    for(const classification of ["SYNTHETIC","PRIVATE_SUMMARY","PRIVATE_FINANCIAL","RESTRICTED"] as const){
      await expect(policy.send({purpose:"research",recipient:"reviewed",destination,datum:classifyRecord(classification,"SYNTHETIC_PRIVATE_CANARY")})).rejects.toThrow("NETWORK_POLICY_DENIED");
    }
    await expect(policy.send({purpose:"research",recipient:"reviewed",destination,datum:{classification:"PUBLIC"}})).rejects.toThrow("NETWORK_POLICY_DENIED");
    await policy.send({purpose:"research",recipient:"reviewed",destination,datum:classifyRecord("PUBLIC","synthetic public contract probe")});
    expect(sent).toEqual(["synthetic public contract probe"]);expect(denied).toEqual(Array(5).fill("EGRESS_DENIED"));
  });
});
