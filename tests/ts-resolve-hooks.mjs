// Node 的 ESM 解析要求相对导入写全扩展名，而 src 下的代码走的是 Next 的打包器解析
// （`import { db } from "./db"`）。没有这个钩子，任何带相对导入的 lib 模块都没法用
// node --test 直接加载——那等于「为了能测试而改生产代码的写法」，本末倒置。
//
// 这里只做一件事：相对说明符缺扩展名时，先试 `.ts`，再退回默认解析。
export async function resolve(specifier, context, nextResolve) {
  const isRelative = specifier.startsWith("./") || specifier.startsWith("../");
  const hasExtension = /\.[A-Za-z0-9]+$/.test(specifier);
  if (isRelative && !hasExtension) {
    try {
      return await nextResolve(`${specifier}.ts`, context);
    } catch {
      /* 不是 .ts，落回默认解析 */
    }
  }
  return nextResolve(specifier, context);
}
