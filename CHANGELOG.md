CHANGELOG
=========


2.0.0 - 2026-12-23
------------------

**Upgrading:** An app without route files no longer starts silently. If that is what you want for now, add `routes/index.js` with `module.exports = {};`.

* Breaking: It is an error when no route files are found, because the folder is empty, missing or wrong, or the pattern matches nothing. The message has the full path and the pattern. Previously only a missing folder was an error.
* Factory functions may return a promise. Previously these files silently added no routes. With `sync: true` this is an error.
* Factory functions may return an ES module with a default export, such as from `import()`.
* TypeScript: `RouteFactory` may return a promise.


1.6.0 - 2026-12-23
------------------

* Fixed routes starting with `/routes/` when `routesPath` is a relative path that starts with `./`, which is the default. Versions 1.4.0 and 1.5.0 served `routes/login.js` as `/routes/login` instead of `/login`.
* Fixed `routesPath` with special characters, such as `[`, `(` and Windows separators.
* Fixed parameters with more than one hyphen. `_a-b-c` is now only `:aBC`.
* Fixed servers that use the first matching route, such as Express. `pets/list.js` is now reachable next to `pets/_name.js`.
* Fixed named routes losing the name when the files are loaded a second time.
* Errors while adding routes, such as an unknown method or a duplicate route, go to the callback.
* Errors thrown in the callback are uncaught exceptions again instead of unhandled rejections.
* Route files may be ES modules, and `export default` may be an object.
* TypeScript: route objects may have a `name` and arrays of functions, and handlers may declare their own request and response types.
* Requires Node.js 20 or newer. (glob 13, in version 1.5.0, allowed Node.js 18.)


1.1.1 - 2018-04-11
------------------

* Fixing issue #4: When using a route file that isn't `index.js`, this breaks in Restify.


1.1.0 - 2016-07-21
------------------

This breaks backwards compatibility in an obscure way.  Minor version number increased because of the behavior change.

* Changed parameterized routes so hyphenated parameters are changed to camel case.  For example, `routes/_account-id/index.js` will change into the route `/:accountId/index.js`.


1.0.5 - 2016-05-30
------------------

* Removed a debug line that was foolishly left in the code.


1.0.4 - 2016-05-30
------------------

* Implemented a workaround to [node-restify issue #1115](https://github.com/restify/node-restify/issues/1115).  When dealing with named routes, only the first one is entered with that name.  The rest have a unique, modified name.


1.0.3 - 2016-05-27
------------------

* Corrected ability to have named routes.  This may be Restify-specific, so make sure you know what server you are using before you use the "name" property.


1.0.2 - 2016-04-29
------------------

* Updates from @AbsentSemicolon from a code review.  Thanks!
* No functional changes.


1.0.1 - 2016-04-28
------------------

* Lots of bugfixes.


1.0.0 - 2016-04-28
------------------

* Initial release.
