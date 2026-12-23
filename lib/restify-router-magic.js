"use strict";

module.exports = function (loadRoutes, parseConfig, scanFiles) {
    /**
     * Splits a URI into segments, ignoring a slash at the end.
     *
     * @param {string} uri
     * @return {Array.<string>}
     */
    function segments(uri) {
        return uri.replace(/\/$/, "").split("/");
    }


    /**
     * Sorts deeper paths first and fixed segments before parameters. Some
     * servers, such as Express, use the first route that matches and would
     * never reach "/pets/list" when "/pets/:name" comes first.
     *
     * @param {fileLoader~routeDef} a
     * @param {fileLoader~routeDef} b
     * @return {number}
     */
    function compareRouteDefs(a, b) {
        var aSegments, bSegments, i;

        aSegments = segments(a.uri);
        bSegments = segments(b.uri);

        if (aSegments.length !== bSegments.length) {
            return bSegments.length - aSegments.length;
        }

        for (i = 0; i < aSegments.length; i += 1) {
            if (aSegments[i] !== bSegments[i]) {
                if (aSegments[i].startsWith(":") !== bSegments[i].startsWith(":")) {
                    return aSegments[i].startsWith(":") ? 1 : -1;
                }

                return aSegments[i] < bSegments[i] ? -1 : 1;
            }
        }

        // The same, except possibly for the slash at the end, which goes first
        return b.uri.length - a.uri.length;
    }


    /**
     * Adds one route to the server.
     *
     * @param {Object} server Has methods for HTTP verbs
     * @param {fileLoader~routeDef} routeDef
     * @throws {Error} when the server does not support the method
     */
    function addRoute(server, routeDef) {
        var firstParam;

        if (routeDef.serverMethod) {
            if (routeDef.name) {
                firstParam = {
                    name: routeDef.name,
                    path: routeDef.uri
                };
            } else {
                firstParam = routeDef.uri;
            }

            server[routeDef.serverMethod].apply(server, [
                firstParam
            ].concat(routeDef.middleware));
        } else if (server.addRoute) {
            server.addRoute(routeDef.httpMethod.toUpperCase(), routeDef.uri, routeDef.middleware);
        } else {
            throw new Error(`Could not map method to function on server object: ${routeDef.httpMethod}, file: ${routeDef.filename}`);
        }
    }


    /**
     * Configure the server to have a set of routes that are based on the names
     * of route files.  Methods are defined by the route file contents.
     *
     * @param {Object} server Has methods for HTTP verbs
     * @param {configParser~config} [config] configuration object
     * @param {Function(err)} callback Executed when done searching
     */
    function restifyRouterMagic(server, config, callback) {
        // Config and callback are both optional.  Detect if only config is missing.
        if (typeof config === "function") {
            callback = config;
            config = {};
        }

        if (typeof callback !== "function") {
            callback = function (err) {
                if (err) {
                    throw err;
                }
            };
        }

        // Set default values, validate incoming values
        config = parseConfig(config);
        scanFiles(config, function (err, files) {
            if (err) {
                callback(err);

                return;
            }

            loadRoutes(server, config, files, function (err, routeDefs) {
                if (err) {
                    callback(err);

                    return;
                }

                try {
                    routeDefs.sort(compareRouteDefs).forEach(function (routeDef) {
                        addRoute(server, routeDef);
                    });
                } catch (e) {
                    err = e;
                }

                callback(err || null);
            });
        });
    }


    return restifyRouterMagic;
};
