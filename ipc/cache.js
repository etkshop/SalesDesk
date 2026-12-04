// IPC-домен: кэш записей.
module.exports = function installCache({ handle, db }) {
handle('cacheGet',()=>db().load());handle('cachedBody',k=>db().body(k));handle('cachePut',data=>{db().patch(data);return true});
};
