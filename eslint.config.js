"use strict";

const globals = require("globals");
const js = require("@eslint/js");

module.exports = [
    js.configs.recommended,
    {
        languageOptions: {
            sourceType: "commonjs",
            globals: { ...globals.node, ...globals.jasmine }
        }
    }
];
