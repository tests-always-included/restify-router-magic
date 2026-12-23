"use strict";

module.exports = function (fs, glob, path) {
    /**
     * Makes the error for when there is nothing to load. The path is resolved
     * because a wrong working directory is a likely cause.
     *
     * @param {configParser~config} config
     * @param {Error} [cause] Why the folder is not readable
     * @return {Error}
     */
    function noFilesError(config, cause) {
        var err;

        err = new Error(`No route files found in "${path.resolve(config.routesPath)}" matching "${config.routesMatch}"${cause ? ": " + cause.message : ""}`, cause && { cause: cause });

        if (cause) {
            err.code = cause.code;
        }

        return err;
    }


    /**
     * Scan for files that match the specifications in the configuration.
     *
     * Uses node-glob for the real hard work.
     *
     * @param {configParser~config} config
     * @param {Function} callback
     */
    function scanFiles(config, callback) {
        var files, globOptions;

        globOptions = {
            // The path is not part of the pattern because it may contain
            // characters that are special, such as Windows separators.
            cwd: config.routesPath,

            // Only match files
            nodir: true
        };

        // Glob reports filenames relative to the path
        function finish(filenames) {
            if (!filenames.length) {
                callback(noFilesError(config));

                return;
            }

            callback(null, filenames.map(function (filename) {
                return config.routesPath + filename;
            }));
        }

        // Begin the scan
        if (!config.sync) {
            fs.access(config.routesPath, fs.constants.R_OK, function (err) {
                if (err) {
                    callback(noFilesError(config, err));
                } else {
                    // Leave the promise before calling back. Otherwise errors
                    // thrown by the callback become unhandled rejections.
                    glob.glob(config.routesMatch, globOptions).then(
                        (filenames) => setImmediate(finish, filenames),
                        (e) => setImmediate(callback, e)
                    );
                }
            });
        } else {
            try {
                fs.accessSync(config.routesPath, fs.constants.R_OK);
            } catch (e) {
                callback(noFilesError(config, e));

                return;
            }

            try {
                files = glob.globSync(config.routesMatch, globOptions);
            } catch (e) {
                callback(e);

                return;
            }

            finish(files);
        }
    }

    return scanFiles;
};
