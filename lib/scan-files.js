"use strict";

module.exports = function (fs, glob) {
    /**
     * Scan for files that match the specifications in the configuration.
     *
     * Uses node-glob for the real hard work.
     *
     * @param {configParser~config} config
     * @param {Function} callback
     */
    function scanFiles(config, callback) {
        var err, files, globOptions;

        globOptions = {
            // The path is not part of the pattern because it may contain
            // characters that are special, such as Windows separators.
            cwd: config.routesPath,

            // Only match files
            nodir: true
        };

        // Glob reports filenames relative to the path
        function addPath(filenames) {
            return filenames.map(function (filename) {
                return config.routesPath + filename;
            });
        }

        // Begin the scan
        if (!config.sync) {
            fs.access(config.routesPath, fs.constants.R_OK, function (err) {
                if (err) {
                    callback(err);
                } else {
                    // Leave the promise before calling back. Otherwise errors
                    // thrown by the callback become unhandled rejections.
                    glob.glob(config.routesMatch, globOptions).then(
                        (filenames) => setImmediate(callback, null, addPath(filenames)),
                        (e) => setImmediate(callback, e)
                    );
                }
            });
        } else {
            err = null;
            files = null;

            try {
                fs.accessSync(config.routesPath, fs.constants.R_OK);
                files = addPath(glob.globSync(config.routesMatch, globOptions));
            } catch (e) {
                err = e;
            }

            callback(err, files);
        }
    }

    return scanFiles;
};
