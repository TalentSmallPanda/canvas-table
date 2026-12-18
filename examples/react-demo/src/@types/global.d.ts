// interface Window {
//   __POWERED_BY_QIANKUN__?: boolean;
// }

type N = number;

type S = string;

type B = boolean;

// 多参数fn
type Fn<T extends any[] = any[], K = void> = (...args: T) => K;

// 单参数fn
type SingleFn<T = unknown, K = void> = Fn<[T], K>;
