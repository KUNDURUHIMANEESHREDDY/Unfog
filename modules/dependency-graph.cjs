'use strict';
// Compatibility export; one graph implementation shared with the offline browser.
const {analyzeDependencies}=require('./briefcompiler.js');
module.exports=Object.freeze({analyzeDependencies});
