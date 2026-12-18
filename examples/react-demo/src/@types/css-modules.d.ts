declare module "*.scss" {
  const classes: { [className: string]: string };
  export default classes;
}
declare module "*.less" {
  const classes: { [className: string]: string };
  export default classes;
}
declare module "*.css";

declare module "*.module.scss" {
  const classes: CSSModuleClasses;
  export default classes;
}
declare module "*.module.less" {
  const classes: CSSModuleClasses;
  export default classes;
}
