// 由 npm test 通过 --import 载入，把上面的解析钩子注册进模块加载器。
import { register } from "node:module";
register("./ts-resolve-hooks.mjs", import.meta.url);
