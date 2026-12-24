import 'dart:js_interop';

@JS('aiFlowReward')
external JSPromise<JSBoolean> _show(JSString key, JSString ticket);

Future<bool> showAiReward(String key, String ticket) async =>
    (await _show(key.toJS, ticket.toJS).toDart).toDart;
