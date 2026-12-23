Restify Router Magic
====================

Generates [Restify] routes from the files in a folder, so the folder structure is your list of routes. Route files can export a factory function to receive dependencies. It also works with [Express], [restiq] and similar servers.

    npm install restify-router-magic


Example
-------

Start with `app.js`:

    const restify = require("restify");
    const restifyRouterMagic = require("restify-router-magic");
    const server = restify.createServer();

    restifyRouterMagic(server, (err) => {
        if (err) {
            throw err;
        }

        server.listen(8080, () => console.log("Listening on port 8080"));
    });

Then add `routes/index.js`:

    module.exports = {
        get(req, res, next) {
            res.send("Hello world!");
            next();
        }
    };

That's all. Add more files to `routes/` to get more routes.


Filenames
---------

| Filename                       | Route                              |
|--------------------------------|------------------------------------|
| `routes/index.js`              | `/`                                |
| `routes/login.js`              | `/login`                           |
| `routes/status-page.js`        | `/statusPage` and `/status-page`   |
| `routes/pets/index.js`         | `/pets` and `/pets/`               |
| `routes/pets/list.js`          | `/pets/list`                       |
| `routes/pets/_name/index.js`   | `/pets/:name` and `/pets/:name/`   |
| `routes/pets/_tag-id/index.js` | `/pets/:tagId` and `/pets/:tagId/` |

* A leading underscore makes a parameter. Hyphens in it become camel case, so you can use `req.params.tagId`.
* The options `camelCase` and `indexWithSlash` select one spelling instead of both.
* Fixed names are added before parameters, so `/pets/list` is not mistaken for a pet's name.
* Files and folders that start with a dot are skipped.
* **Every other matching file is loaded**, including tests. If they live in the same folder, exclude them, for example with `routesMatch: "**/!(*.spec).js"`.


Route Files
-----------

Export an object with HTTP methods as the property names, in upper or lower case. Use the real method names, `delete` and `options`, not Restify's `del` and `opts`. A value is one function or an array of functions.

    module.exports = {
        get: [checkLogin, showPage],
        post: savePage
    };

Export a function to receive the server, the path and your options. It is called once for each spelling of the route.

    // app.js
    restifyRouterMagic(server, { options: { suffix: "!" } });

    // routes/_thing/index.js
    module.exports = (server, path, options) => ({
        get(req, res, next) {
            // GET /elephants sends "elephants!"
            res.send(req.params.thing + options.suffix);
            next();
        }
    });

The function may be `async` or return a promise. Routes are added when all files are loaded, and a rejection is reported like any other error. This does not work with `sync: true`.

    module.exports = async (server, path, options) => {
        const pets = await options.database.collection("pets");

        return {
            async get(req, res) {
                res.send(await pets.list());
            }
        };
    };

ES modules work the same way with `export default`. For `.mjs` files, set `indexName: "index.mjs"` and `routesMatch: "**/*.mjs"`. They need Node.js 20.19, 22.12 or newer, and can't use top-level `await`.


### Named Routes

With Restify, the special property `name` names the route, so you can make links with `server.router.render()`. Do not use it with other servers.

    // routes/city/_name.js
    module.exports = {
        name: "city-detail",
        get(req, res, next) {
            res.send("city: " + req.params.name);
            next();
        }
    };

    // Elsewhere. The result is "/city/Minneapolis?state=MN"
    server.router.render("city-detail", { name: "Minneapolis" }, { state: "MN" });


API
---

`restifyRouterMagic(server, [config], [callback])`

The callback receives an error when there are no matching files, a route file does not load, or the server refuses a route. Without a callback, the error is thrown.

| Option           | Default       | Meaning |
|------------------|---------------|---------|
| `camelCase`      | `"both"`      | `"force"` turns `home-address.js` into `/homeAddress`, `"never"` into `/home-address`. |
| `indexName`      | `"index.js"`  | The file that stands for its folder. |
| `indexWithSlash` | `"both"`      | `"force"` adds only `/pets/` for `pets/index.js`, `"never"` only `/pets`. |
| `options`        | `null`        | Passed to factory functions. |
| `routesMatch`    | `"**/*.js"`   | [Glob] pattern for the files to load. |
| `routesPath`     | `"./routes/"` | The folder, relative to the working directory of the process. |
| `sync`           | `false`       | `true` finds the files and calls the callback before returning. Route files can't use promises to make their routes. |


TypeScript
----------

Definitions are included. When you run `.ts` files directly, tell the library to look for them. The pattern skips `.d.ts` files.

    import restifyRouterMagic, { Route } from "restify-router-magic";

    restifyRouterMagic(server, {
        indexName: "index.ts",
        routesMatch: "**/!(*.d).ts"
    });

    // routes/index.ts
    const route: Route = {
        get(req, res, next) {
            res.send("Hello world!");
            next();
        }
    };

    export default route;


Development
-----------

    npm install
    npm test


License
-------

[MIT, plus a non-advertising clause and an acknowledgment clause](LICENSE.md).


[Express]: https://expressjs.com/
[Glob]: https://github.com/isaacs/node-glob
[Restify]: http://restify.com/
[restiq]: https://github.com/andrasq/node-restiq
