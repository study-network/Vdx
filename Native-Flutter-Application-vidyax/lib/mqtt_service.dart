import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:mqtt_client/mqtt_client.dart';
import 'package:mqtt_client/mqtt_server_client.dart';

class PollEvent {
  final String id;
  final String question;
  final List<String> options;
  final bool isResult;
  final Map<String, double>? results; // e.g., {'A': 45.0, 'B': 20.0}
  final String? correctAnswer;

  PollEvent({
    required this.id,
    required this.question,
    required this.options,
    this.isResult = false,
    this.results,
    this.correctAnswer,
  });
}

class MqttService {
  MqttServerClient? _client;
  final String _brokerUrl = 'mqtt-ws.nexttoppers.com';
  final int _port = 1883;
  
  final _pollStreamController = StreamController<PollEvent>.broadcast();
  Stream<PollEvent> get pollStream => _pollStreamController.stream;

  bool _isConnected = false;
  String? _currentTopic;

  Future<void> connectAndSubscribe(String chatNode) async {
    if (_isConnected && _currentTopic == chatNode) return; // Already connected to this node
    
    await disconnect(); // Disconnect previous if any

    final clientId = 'vidyax_client_${DateTime.now().millisecondsSinceEpoch}';
    _client = MqttServerClient.withPort(_brokerUrl, clientId, _port);
    _client!.logging(on: false);
    _client!.keepAlivePeriod = 60;
    _client!.onDisconnected = _onDisconnected;
    _client!.onConnected = _onConnected;
    _client!.onSubscribed = _onSubscribed;
    
    final connMess = MqttConnectMessage()
        .withClientIdentifier(clientId)
        .startClean() // Non persistent session
        .withWillQos(MqttQos.atLeastOnce);
    
    _client!.connectionMessage = connMess;

    try {
      debugPrint('[MQTT] Connecting to $_brokerUrl:$_port...');
      await _client!.connect();
    } catch (e) {
      debugPrint('[MQTT] Connection exception: $e');
      _client!.disconnect();
      return;
    }

    if (_client!.connectionStatus!.state == MqttConnectionState.connected) {
      debugPrint('[MQTT] Connected!');
      _isConnected = true;
      _currentTopic = chatNode;
      _client!.subscribe(chatNode, MqttQos.atLeastOnce);

      _client!.updates!.listen((List<MqttReceivedMessage<MqttMessage?>>? c) {
        final recMess = c![0].payload as MqttPublishMessage;
        final pt = MqttPublishPayload.bytesToStringAsString(recMess.payload.message);

        _handleIncomingMessage(pt);
      });
    } else {
      debugPrint('[MQTT] Failed to connect, status is ${_client!.connectionStatus}');
      _client!.disconnect();
    }
  }

  void _handleIncomingMessage(String payload) {
    try {
      final data = json.decode(payload);
      
      // Generic parser: Next Toppers payload might have "type" or "action"
      // Since we don't have the exact format yet, we look for common poll signatures.
      final type = data['type']?.toString().toLowerCase() ?? data['action']?.toString().toLowerCase() ?? '';
      
      // Attempt to identify if it's a poll
      if (type.contains('poll') || data.containsKey('options')) {
        final isEnd = type.contains('end') || type.contains('result');
        
        List<String> options = [];
        if (data['options'] is List) {
          options = (data['options'] as List).map((e) => e.toString()).toList();
        } else if (data['poll_options'] is List) {
          options = (data['poll_options'] as List).map((e) => e.toString()).toList();
        } else {
          options = ['A', 'B', 'C', 'D']; // Fallback default
        }

        Map<String, double>? results;
        if (isEnd && data['results'] is Map) {
           results = {};
           (data['results'] as Map).forEach((k, v) {
             results![k.toString()] = double.tryParse(v.toString()) ?? 0.0;
           });
        }

        final poll = PollEvent(
          id: data['poll_id']?.toString() ?? data['id']?.toString() ?? DateTime.now().millisecondsSinceEpoch.toString(),
          question: data['question']?.toString() ?? data['title']?.toString() ?? 'Live Poll',
          options: options,
          isResult: isEnd,
          results: results,
          correctAnswer: data['correct_answer']?.toString(),
        );

        _pollStreamController.add(poll);
      }
      
    } catch (e) {
      // Not a valid JSON or parsing error, ignore
    }
  }

  void _onConnected() {
    debugPrint('[MQTT] OnConnected client callback');
  }

  void _onDisconnected() {
    debugPrint('[MQTT] OnDisconnected client callback');
    _isConnected = false;
  }

  void _onSubscribed(String topic) {
    debugPrint('[MQTT] Subscribed to topic $topic');
  }

  Future<void> disconnect() async {
    if (_client != null && _client!.connectionStatus?.state == MqttConnectionState.connected) {
      _client!.disconnect();
    }
    _isConnected = false;
    _currentTopic = null;
  }
  
  void dispose() {
    disconnect();
    _pollStreamController.close();
  }
}
