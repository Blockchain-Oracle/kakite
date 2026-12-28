// Makes `mac_call` in Swift callable from JavaScript as `call(name, json)`, which returns a promise.
// The work runs on Node's own background threads, so a slow or frozen app never freezes ours.
// `listen(hear)` is the other way round: Swift says something happened, by name.
#include <node_api.h>
#include <stdlib.h>
#include <string.h>

char *mac_call(const char *name, const char *input);
void mac_listen(void (*tell)(const char *news));

typedef struct {
  napi_async_work work;
  napi_deferred deferred;
  char *name;
  char *input;
  char *output;
} Job;

static char *copy_string(napi_env env, napi_value value) {
  size_t length = 0;
  if (napi_get_value_string_utf8(env, value, NULL, 0, &length) != napi_ok) return NULL;
  char *text = malloc(length + 1);
  if (text) napi_get_value_string_utf8(env, value, text, length + 1, &length);
  return text;
}

static void run(napi_env env, void *data) {
  (void)env;
  Job *job = data;
  job->output = mac_call(job->name, job->input);
}

static void finish(napi_env env, napi_status status, void *data) {
  Job *job = data;
  napi_value value;
  if (status == napi_ok && job->output) {
    napi_create_string_utf8(env, job->output, NAPI_AUTO_LENGTH, &value);
    napi_resolve_deferred(env, job->deferred, value);
  } else {
    napi_value message;
    napi_create_string_utf8(env, "the Mac call failed", NAPI_AUTO_LENGTH, &message);
    napi_create_error(env, NULL, message, &value);
    napi_reject_deferred(env, job->deferred, value);
  }
  napi_delete_async_work(env, job->work);
  free(job->name);
  free(job->input);
  free(job->output);
  free(job);
}

static napi_value call(napi_env env, napi_callback_info info) {
  size_t count = 2;
  napi_value arguments[2];
  napi_get_cb_info(env, info, &count, arguments, NULL, NULL);
  Job *job = calloc(1, sizeof(Job));
  if (job && count == 2) {
    job->name = copy_string(env, arguments[0]);
    job->input = copy_string(env, arguments[1]);
  }
  if (!job || !job->name || !job->input) {
    if (job) {
      free(job->name);
      free(job->input);
      free(job);
    }
    napi_throw_type_error(env, NULL, "call(name, json) takes two strings");
    return NULL;
  }
  napi_value promise, label;
  napi_create_promise(env, &job->deferred, &promise);
  napi_create_string_utf8(env, "mac_call", NAPI_AUTO_LENGTH, &label);
  napi_create_async_work(env, NULL, label, run, finish, job, &job->work);
  napi_queue_async_work(env, job->work);
  return promise;
}

static napi_threadsafe_function hearer;

static void tell(const char *news) {
  char *copy = strdup(news);
  if (copy && napi_call_threadsafe_function(hearer, copy, napi_tsfn_nonblocking) != napi_ok) free(copy);
}

static void hear(napi_env env, napi_value listener, void *context, void *data) {
  (void)context;
  napi_value nobody, news;
  // There is no environment left while the app is quitting.
  if (env && listener) {
    napi_get_undefined(env, &nobody);
    napi_create_string_utf8(env, data, NAPI_AUTO_LENGTH, &news);
    napi_call_function(env, nobody, listener, 1, &news, NULL);
  }
  free(data);
}

static napi_value listen(napi_env env, napi_callback_info info) {
  size_t count = 1;
  napi_value listener, label;
  napi_get_cb_info(env, info, &count, &listener, NULL, NULL);
  if (count != 1 || hearer) {
    napi_throw_type_error(env, NULL, "listen(hear) takes one function, once");
    return NULL;
  }
  napi_create_string_utf8(env, "mac_listen", NAPI_AUTO_LENGTH, &label);
  if (napi_create_threadsafe_function(env, listener, NULL, label, 0, 1, NULL, NULL, NULL, hear, &hearer) != napi_ok) return NULL;
  // Listening alone never keeps the app from quitting.
  napi_unref_threadsafe_function(env, hearer);
  mac_listen(tell);
  return NULL;
}

NAPI_MODULE_INIT() {
  napi_value function;
  napi_create_function(env, "listen", NAPI_AUTO_LENGTH, listen, NULL, &function);
  napi_set_named_property(env, exports, "listen", function);
  napi_create_function(env, "call", NAPI_AUTO_LENGTH, call, NULL, &function);
  napi_set_named_property(env, exports, "call", function);
  return exports;
}
