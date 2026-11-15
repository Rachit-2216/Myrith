import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const themeCss = readFileSync(new URL("../../src/renderer/styles.css",import.meta.url),"utf8");
const vaultCss = readFileSync(new URL("../../src/renderer/vault/vault.css",import.meta.url),"utf8");
function declarations(css: string, selector: string) {
  const start = css.indexOf(`${selector}{`) >= 0 ? css.indexOf(`${selector}{`) : css.indexOf(`${selector} {`);
  if(start < 0) throw new Error(`Missing CSS selector ${selector}`);
  const block = css.slice(css.indexOf("{",start)+1,css.indexOf("}",start));
  return Object.fromEntries([...block.matchAll(/([\w-]+)\s*:\s*([^;]+)(?:;|$)/g)].map(match => [match[1]!,match[2]!.trim()]));
}
function luminance(hex: string) {
  const channels = hex.replace("#","").match(/../g)!.map(value => {
    const component = parseInt(value,16)/255;
    return component <= .04045 ? component/12.92 : ((component+.055)/1.055)**2.4;
  });
  return channels[0]!*.2126+channels[1]!*.7152+channels[2]!*.0722;
}
describe("vault text contrast",() => {
  it.each(["dark","light"])("keeps the eyebrow readable on the %s card",theme => {
    const tokens = {...declarations(themeCss,":root"),...(theme === "light" ? declarations(themeCss,':root[data-theme="light"]') : {})};
    const color = declarations(vaultCss,".vault-eyebrow").color!;
    const token = color.match(/^var\((--[\w-]+)\)$/)?.[1];
    const foreground = luminance(token ? tokens[token]! : color);
    const background = luminance(tokens["--surface"]!);
    expect((Math.max(foreground,background)+.05)/(Math.min(foreground,background)+.05)).toBeGreaterThanOrEqual(4.5);
  });
});
