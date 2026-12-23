"use strict";

const { spawnSync } = require("child_process");
const express = require("express");
const fs = require("fs");
const os = require("os");
const path = require("path");
const restify = require("restify");
const restifyRouterMagic = require("..");

describe("with real files and servers", function () {
    let cwd, dir, listener;

    beforeEach(function () {
        cwd = process.cwd();
        dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "router-magic-")));
        process.chdir(dir);
        fs.mkdirSync("routes");
    });
    afterEach(async function () {
        process.chdir(cwd);
        if (listener) {
            await new Promise((resolve) => listener.close(resolve));
            listener = null;
        }
        fs.rmSync(dir, { recursive: true });
    });

    function write(file, content) {
        fs.mkdirSync(path.dirname(path.join("routes", file)), { recursive: true });
        fs.writeFileSync(path.join("routes", file), content);
    }

    // The route answers with its filename and the parameters. Restify needs
    // next() after the response and Express must not have it.
    function route(file, extra) {
        write(file, `module.exports = { get(req, res, next) {
            res.send({ file: ${JSON.stringify(file)}, params: req.params });
            return req.app ? null : next();
        } ${extra || ""} };`);
    }

    function setup(server, config) {
        return new Promise((resolve, reject) => {
            restifyRouterMagic(server, config, (err) => err ? reject(err) : resolve());
        });
    }

    async function start(server, config) {
        await setup(server, config);
        await new Promise((resolve) => {
            listener = server.listen(0, "127.0.0.1", resolve) || server;
        });

        return async (uri) => {
            const response = await fetch(`http://127.0.0.1:${listener.address().port}${uri}`);

            return response.status === 200 ? response.json() : response.status;
        };
    }

    const servers = {
        Restify: () => restify.createServer(),
        Express: () => express()
    };

    for (const [name, create] of Object.entries(servers)) {
        for (const sync of [false, true]) {
            it(`serves the documented routes with ${name}, sync: ${sync}`, async function () {
                const files = ["index.js", "login.js", "status-page.js", "pets/index.js", "pets/list.js", "pets/_tag-id/index.js", "file.name.js"];

                files.forEach((file) => route(file));
                const get = await start(create(), { sync });
                const found = async (uri) => (await get(uri)).file;

                expect(await found("/")).toBe("index.js");
                expect(await found("/login")).toBe("login.js");
                expect(await found("/statusPage")).toBe("status-page.js");
                expect(await found("/status-page")).toBe("status-page.js");
                expect(await found("/pets")).toBe("pets/index.js");
                expect(await found("/pets/")).toBe("pets/index.js");
                expect(await found("/file.name")).toBe("file.name.js");
                expect(await get("/pets/7")).toEqual({ file: "pets/_tag-id/index.js", params: { tagId: "7" } });
                expect(await found("/pets/list")).toBe("pets/list.js");
                expect(await get("/routes/login")).toBe(404);
            });
        }
    }

    it("prefers a fixed name over a parameter folder with Express", async function () {
        route("about.js");
        route("_name/index.js");
        const get = await start(express());

        expect((await get("/about")).file).toBe("about.js");
        expect((await get("/other")).params).toEqual({ name: "other" });
    });
    it("names the route each time the same files are loaded", async function () {
        route("city/_name.js", ", name: 'city-detail'");
        for (let i = 0; i < 2; i += 1) {
            const server = restify.createServer();

            await setup(server);
            expect(server.router.render("city-detail", { name: "Minneapolis" })).toBe("/city/Minneapolis");
        }
    });
    it("loads ES modules", async function () {
        write("factory.mjs", "export default (server, path) => ({ get(req, res, next) { res.send({ path }); return next(); } });");
        write("object.mjs", "export default { get(req, res, next) { res.send({ object: true }); return next(); } };");
        write("named.mjs", "export const name = 'named'; export function get(req, res, next) { res.send({ named: true }); return next(); }");
        const get = await start(restify.createServer(), { routesMatch: "**/*.mjs" });

        expect(await get("/factory")).toEqual({ path: "/factory" });
        expect(await get("/object")).toEqual({ object: true });
        expect(await get("/named")).toEqual({ named: true });
    });
    it("reports a route file that does not load", async function () {
        write("broken.js", "throw new Error('broken on purpose');");
        await expectAsync(setup(restify.createServer())).toBeRejectedWithError("broken on purpose");
    });
    it("reports methods the server does not have", async function () {
        write("index.js", "module.exports = { brew() {} };");
        await expectAsync(setup(restify.createServer())).toBeRejectedWithError(/Could not map method.*brew.*index\.js/);
        await expectAsync(setup(restify.createServer(), { sync: true })).toBeRejectedWithError(/brew/);
    });
    it("reports routes the server refuses", async function () {
        route("same.js");
        route("same/index.js");
        await expectAsync(setup(restify.createServer())).toBeRejectedWithError(/already declared/);
    });
    for (const sync of [false, true]) {
        describe(`without route files, sync: ${sync}`, function () {
            function message(folder, pattern) {
                return `No route files found in "${path.join(dir, folder)}" matching "${pattern}"`;
            }

            it("reports an empty folder", async function () {
                await expectAsync(setup(restify.createServer(), { sync })).toBeRejectedWithError(message("routes", "**/*.js"));
                await expectAsync(setup(express(), { sync })).toBeRejectedWithError(message("routes", "**/*.js"));
            });
            it("reports a pattern that matches nothing", async function () {
                route("index.js");
                await expectAsync(setup(restify.createServer(), { routesMatch: "*.ts", sync })).toBeRejectedWithError(message("routes", "*.ts"));
            });
            it("reports a missing folder", async function () {
                const error = await setup(restify.createServer(), { routesPath: "missing", sync }).catch((e) => e);

                expect(error.message).toContain(message("missing", "**/*.js"));
                expect(error.code).toBe("ENOENT");
            });
            it("reports a path that is a file", async function () {
                route("index.js");
                const error = await setup(restify.createServer(), { routesPath: "routes/index.js", sync }).catch((e) => e);

                expect(error.message).toContain(message("routes/index.js", "**/*.js"));
                expect(error.code).toBe("ENOTDIR");
            });
            it("accepts a file without routes, as the upgrade note says", async function () {
                write("index.js", "module.exports = {};");
                await expectAsync(setup(restify.createServer(), { sync })).toBeResolved();
            });
        });
    }

    describe("factories that return a promise", function () {
        const slow = "await new Promise((resolve) => setTimeout(resolve, 20));";

        for (const [name, create] of Object.entries(servers)) {
            it(`adds the routes with ${name}`, async function () {
                // The routes of the slow file still go first with Express
                write("pets/list.js", `module.exports = async (server, path, options) => {
                    ${slow}
                    return { get: [(req, res, next) => next(), (req, res, next) => {
                        res.send({ path, options });
                        return req.app ? null : next();
                    }] };
                };`);
                route("pets/_name.js");
                const get = await start(create(), { options: 7 });

                expect(await get("/pets/list")).toEqual({ path: "/pets/list", options: 7 });
                expect((await get("/pets/rex")).params).toEqual({ name: "rex" });
            });
        }

        it("adds routes in the same order, no matter which promise is first", async function () {
            const order = async (first, second) => {
                const added = [];

                write("a.js", `module.exports = async () => { ${first} return { get() {}, name: "a" }; };`);
                write("b.js", `module.exports = async () => { ${second} return { get() {}, post() {} }; };`);
                Object.keys(require.cache).filter((file) => file.startsWith(dir)).forEach((file) => delete require.cache[file]);
                await setup({ get: (uri) => added.push(uri), post: (uri) => added.push(uri) });

                return added;
            };
            const expected = [{ name: "a", path: "/a" }, "/b", "/b"];

            expect(await order(slow, "")).toEqual(expected);
            expect(await order("", slow)).toEqual(expected);
        });
        it("names the route", async function () {
            write("city/_name.js", "module.exports = async () => ({ name: 'city', get(req, res, next) { next(); } });");
            const server = restify.createServer();

            await setup(server);
            expect(server.router.render("city", { name: "Minneapolis" })).toBe("/city/Minneapolis");
        });
        it("accepts import() and require() of an ES module", async function () {
            write("real.mjs", "export default { get(req, res, next) { res.send({ real: true }); return next(); } };");
            write("promise.js", "module.exports = () => import('./real.mjs');");
            write("direct.js", "module.exports = () => require('./real.mjs');");
            const get = await start(restify.createServer());

            expect(await get("/promise")).toEqual({ real: true });
            expect(await get("/direct")).toEqual({ real: true });
        });
        it("treats bad results the same with and without a promise", async function () {
            for (const result of ["undefined", "null", "false", "'text'", "() => {}", "[() => {}]", "{ get: 'text' }", "{ get: Promise.resolve() }"]) {
                const errors = [];

                for (const prefix of ["", "async "]) {
                    write("index.js", `module.exports = ${prefix}() => (${result});`);
                    delete require.cache[path.join(dir, "routes", "index.js")];
                    errors.push(await setup(restify.createServer()).then(() => null, (e) => e.message));
                }

                expect(errors[0]).withContext(result).toContain("index.js");
                expect(errors[1]).withContext(result).toBe(errors[0]);
            }
        });
        it("reports a rejection with the file", async function () {
            write("sub/broken.js", "module.exports = async () => { throw new Error('no database'); };");
            const error = await setup(restify.createServer()).then(() => null, (e) => e);

            expect(error.message).toMatch(/rejected: .*sub.broken\.js: no database$/);
            expect(error.cause.message).toBe("no database");
        });
        it("reports a rejection without a reason", async function () {
            write("index.js", "module.exports = () => Promise.reject();");
            await expectAsync(setup(restify.createServer())).toBeRejectedWithError(/rejected: .*index\.js/);
        });
        it("says to load asynchronously in sync mode", function () {
            write("sub/index.js", "module.exports = async () => { throw new Error('must not be unhandled'); };");
            fs.writeFileSync("app.js", `
                require(${JSON.stringify(path.join(__dirname, ".."))})({}, { sync: true }, (err) => console.log(err.message));
            `);
            const result = spawnSync(process.execPath, ["app.js"], { encoding: "utf8" });

            expect(result.stdout).toMatch(/^Route file returned a promise.*asynchronous.*"sync".*sub.index\.js\n$/);
            expect(result.stderr).toBe("");
        });
    });

    it("throws without a callback in sync mode", function () {
        expect(() => restifyRouterMagic(restify.createServer(), { routesPath: "missing", sync: true })).toThrowError(/ENOENT/);
    });
    it("throws errors from the callback as uncaught exceptions", function () {
        write("index.js", "module.exports = {};");
        fs.writeFileSync("app.js", `
            process.on("unhandledRejection", () => console.log("unhandledRejection"));
            process.on("uncaughtException", (err) => console.log("uncaughtException", err.message));
            require(${JSON.stringify(path.join(__dirname, ".."))})({}, () => { throw new Error("mine"); });
        `);
        expect(spawnSync(process.execPath, ["app.js"], { encoding: "utf8" }).stdout).toBe("uncaughtException mine\n");
    });
    it("has a default export for TypeScript", function () {
        expect(restifyRouterMagic.default).toBe(restifyRouterMagic);
    });
});
