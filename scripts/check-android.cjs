const assert = require("node:assert/strict");
const fs = require("node:fs");
const { getConfig } = require("expo/config");
const profile = require("../eas.json").build["preview-test"];
const expected = "com.rafah_as9.mototrack.test";

assert.equal(profile.node, fs.readFileSync(".nvmrc", "utf8").trim());
assert.equal(profile.distribution, "internal");
assert.equal(profile.android.buildType, "apk");
assert.equal(profile.env.APP_VARIANT, "testing");
assert.equal(process.env.APP_VARIANT, profile.env.APP_VARIANT);
assert.equal(getConfig(process.cwd()).exp.android.package, expected);

const gradle = fs.readFileSync("android/app/build.gradle", "utf8");
assert.equal(gradle.match(/^\s*applicationId\s+["']([^"']+)["']/m)?.[1], expected);
delete process.env.APP_VARIANT;
assert.equal(getConfig(process.cwd()).exp.android.package, "com.rafah_as9.Mototrack");
console.log("Expo e Gradle confirmam", expected);
