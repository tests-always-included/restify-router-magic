"use strict";

const fs = require("fs");
const glob = require("glob");
const os = require("os");
const path = require("path");
const scanFiles = require("../lib/scan-files")(fs, glob, path);

describe("scanFiles", function () {
    let dir;

    beforeEach(function () {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), "router-magic-"));
    });
    afterEach(function () {
        fs.rmSync(dir, { recursive: true });
    });

    function scan(folder, sync) {
        const routesPath = path.join(dir, folder) + "/";

        for (const file of ["index.js", ".hidden.js", "notes.txt", "sub/deep.js", ".git/hook.js"]) {
            fs.mkdirSync(path.dirname(routesPath + file), { recursive: true });
            fs.writeFileSync(routesPath + file, "");
        }

        return new Promise((resolve, reject) => {
            scanFiles({ routesMatch: "**/*.js", routesPath, sync }, (err, files) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(files.map((file) => {
                        expect(file.startsWith(routesPath)).toBe(true);

                        return file.slice(routesPath.length).split(path.sep).join("/");
                    }).sort());
                }
            });
        });
    }

    for (const sync of [false, true]) {
        describe(`with sync: ${sync}`, function () {
            it("finds matching files and skips dotfiles", async function () {
                expect(await scan("routes", sync)).toEqual(["index.js", "sub/deep.js"]);
            });
            it("allows special characters in the path", async function () {
                expect(await scan("a [b] (c) {d,e}", sync)).toEqual(["index.js", "sub/deep.js"]);
            });
            it("reports a missing folder", function (done) {
                scanFiles({ routesMatch: "**/*.js", routesPath: path.join(dir, "missing/"), sync }, (err) => {
                    expect(err.code).toBe("ENOENT");
                    expect(err.message).toContain(`No route files found in "${path.join(dir, "missing")}" matching "**/*.js": ENOENT`);
                    done();
                });
            });
        });
    }

    it("reports errors from glob", function (done) {
        const failure = new Error("fake error");
        const broken = require("../lib/scan-files")(fs, { glob: () => Promise.reject(failure) }, path);

        broken({ routesMatch: "*", routesPath: dir + "/", sync: false }, (err) => {
            expect(err).toBe(failure);
            done();
        });
    });
});
