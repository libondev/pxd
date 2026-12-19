# FAQ

Common problems when using PXD across bundlers and style setups, with their fixes.

## Failed to resolve import "xxx" from xxx

Strict package managers such as pnpm do not hoist dependencies of `pxd`. Add a `.npmrc` to the project root and reinstall:

```
shamefully-hoist=true
```

## :active styles do not apply in mobile Safari

Mobile Safari skips `:active` until the document has handled a touch event — see [this explanation](https://stackoverflow.com/questions/3885018/active-pseudo-class-doesnt-work-in-mobile-safari/33681490#33681490){target="_blank"}. Attach an empty handler on `body`:

```html
<body ontouchstart=""></body>
```
