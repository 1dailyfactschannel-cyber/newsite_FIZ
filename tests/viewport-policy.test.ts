import { test } from "node:test";
import assert from "node:assert/strict";
import { DESKTOP_WIDTH, isDesktopSafari, nativeLayout, resolveLayout, viewportForUserAgent, VIEWPORT_CONTENT } from "../packages/ui/viewport-policy";
const safariDesktop = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15";
const safariMobile = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1";
const chrome = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
test("desktop-class Safari receives logical PC width while mobile remains responsive",()=>{
  assert.equal(isDesktopSafari(safariDesktop),true);
  assert.equal(nativeLayout(safariDesktop),"desktop");
  assert.equal(nativeLayout(safariMobile),"mobile");
  assert.equal(nativeLayout(chrome),"mobile");
  assert.equal(nativeLayout(""),"mobile");
  assert.equal(VIEWPORT_CONTENT.desktop,`width=${DESKTOP_WIDTH}`);
  assert.ok(DESKTOP_WIDTH > 1150);
  assert.equal(VIEWPORT_CONTENT.mobile,"width=device-width, initial-scale=1");
});
test("manual switch stays within the tab and respects new native request modes",()=>{
  assert.equal(resolveLayout(safariMobile,"mobile:desktop"),"desktop");
  assert.equal(resolveLayout(safariDesktop,"desktop:mobile"),"mobile");
  assert.equal(resolveLayout(safariDesktop,"mobile:mobile"),"desktop");
  assert.equal(resolveLayout(safariMobile,"desktop:desktop"),"mobile");
  assert.equal(resolveLayout(safariMobile,null),"mobile");
  assert.equal(resolveLayout(safariDesktop,"invalid"),"desktop");
});

test("server desktop viewport explicitly clears framework default initial scale",()=>{
  const desktop=viewportForUserAgent(safariDesktop);
  assert.deepEqual(desktop,{width:DESKTOP_WIDTH,initialScale:undefined});
  assert.ok(Object.hasOwn(desktop,"initialScale"));
  assert.deepEqual(viewportForUserAgent(safariMobile),{width:"device-width",initialScale:1});
});
