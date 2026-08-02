#!/usr/bin/env node
/**
 * 把 prompt-skills/*.skill（zip 包）解压成同目录下的 markdown 源文件。
 *
 * 运行时 src/lib/promptSkills.ts 读的是解压后的 .md，不是 zip——Node 没有原生 zip
 * 解压，为一次读盘引入运行时依赖不划算。zip 仍是上游产物：skill 更新后重跑本脚本。
 *
 * 自带最小 zip 读取（仅 stored / deflate），避免依赖 unzip 二进制或第三方包。
 *
 *   node scripts/sync-skills.mjs          解压并写入，报告变更
 *   node scripts/sync-skills.mjs --check  只比对不写入，有差异则退出码 1
 */

import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import path from "node:path";

const SKILL_DIR = path.join(process.cwd(), "prompt-skills");
const checkOnly = process.argv.includes("--check");

const EOCD_SIG = 0x06054b50;
const CENTRAL_SIG = 0x02014b50;
const STORED = 0;
const DEFLATED = 8;

/** 从尾部回扫定位 End of Central Directory（注释最长 64KB）。 */
function findEocd(buf) {
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
    if (buf.readUInt32LE(i) === EOCD_SIG) return i;
  }
  throw new Error("不是有效的 zip：找不到 End of Central Directory");
}

/** 解出 zip 里的全部条目，返回 { name, data } 数组。 */
function readZip(buf) {
  const eocd = findEocd(buf);
  const count = buf.readUInt16LE(eocd + 10);
  let ptr = buf.readUInt32LE(eocd + 16);
  const entries = [];

  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(ptr) !== CENTRAL_SIG) throw new Error("中央目录条目签名不符");

    const method = buf.readUInt16LE(ptr + 10);
    const compressedSize = buf.readUInt32LE(ptr + 20);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localOffset = buf.readUInt32LE(ptr + 42);
    const name = buf.subarray(ptr + 46, ptr + 46 + nameLen).toString("utf8");

    // 本地头的 name/extra 长度可能与中央目录不同，必须重读。
    const localNameLen = buf.readUInt16LE(localOffset + 26);
    const localExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const raw = buf.subarray(dataStart, dataStart + compressedSize);

    if (!name.endsWith("/")) {
      if (method === STORED) entries.push({ name, data: Buffer.from(raw) });
      else if (method === DEFLATED) entries.push({ name, data: inflateRawSync(raw) });
      else throw new Error(`${name}: 不支持的压缩方式 ${method}`);
    }

    ptr += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

if (!existsSync(SKILL_DIR)) {
  console.error(`找不到 ${SKILL_DIR}`);
  process.exit(1);
}

const archives = readdirSync(SKILL_DIR).filter((f) => f.endsWith(".skill")).sort();
if (archives.length === 0) {
  console.error(`${SKILL_DIR} 下没有 .skill 包`);
  process.exit(1);
}

const changed = [];
let total = 0;

for (const archive of archives) {
  for (const entry of readZip(readFileSync(path.join(SKILL_DIR, archive)))) {
    const dest = path.join(SKILL_DIR, entry.name);
    total++;

    const existing = existsSync(dest) ? readFileSync(dest) : null;
    if (existing && existing.equals(entry.data)) continue;

    changed.push(`${existing ? "变更" : "新增"}  ${entry.name}`);
    if (!checkOnly) {
      mkdirSync(path.dirname(dest), { recursive: true });
      writeFileSync(dest, entry.data);
    }
  }
}

console.log(`${archives.length} 个 skill 包，${total} 个文件。`);
if (changed.length === 0) {
  console.log("解压结果与仓库内容一致，无需改动。");
  process.exit(0);
}

for (const line of changed) console.log(`  ${line}`);

if (checkOnly) {
  console.error(`\n有 ${changed.length} 个文件与 .skill 包不一致，请运行 npm run skills:sync。`);
  process.exit(1);
}
console.log(`\n已写入 ${changed.length} 个文件。`);
