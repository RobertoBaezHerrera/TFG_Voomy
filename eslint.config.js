// eslint.config.js
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");
const eslintPluginPrettierRecommended = require('eslint-plugin-prettier/recommended');

module.exports = defineConfig([
  expoConfig,
  eslintPluginPrettierRecommended,
  {
    rules: {
      "prettier/prettier": ["off", { 
        "trailingComma": "all",
        "endOfLine": "auto"
      }],
    },
    ignores: ["dist/*"],
  }
]);
