using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;

namespace Neuroaventura.WhaleLookout
{
    [Serializable]
    public class TrialRecord
    {
        public int trialNumber;
        public int level;
        public string stimulusType;
        public float spawnTimestamp;
        public float responseTimestamp;
        public float reactionTimeMs;
        public string outcome;
        public float stimulusDurationMs;
        public Vector2 spawnPosition;
    }

    [Serializable]
    public class SessionTelemetry
    {
        public string sessionId;
        public string stationId = "estacion_1_mirador_ballenas";
        public string date;
        public int currentLevel;
        public int totalTrials;
        public int hits;
        public int omissions;
        public int commissions;
        public int correctRejections;
        public int distractorTaps;
        public int anticipations;
        public float meanReactionTimeMs;
        public float score;
        public int starsEarned;
        public List<TrialRecord> trials = new List<TrialRecord>();
    }

    public class TelemetryManager : MonoBehaviour
    {
        public static TelemetryManager Instance { get; private set; }

        private SessionTelemetry currentSession;
        private string storageFilePath;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
            storageFilePath = Path.Combine(Application.persistentDataPath, "telemetry_sessions.json");
            StartNewSession(1);
        }

        public void StartNewSession(int level)
        {
            currentSession = new SessionTelemetry
            {
                sessionId = Guid.NewGuid().ToString().Substring(0, 8),
                date = DateTime.UtcNow.ToString("o"),
                currentLevel = level,
                trials = new List<TrialRecord>()
            };
        }

        public void RecordTrial(int trialNum, int level, StimulusType type, float spawnTime, float responseTime, float durationMs, Vector2 pos, TrialOutcome outcome)
        {
            float rt = (responseTime > 0) ? (responseTime - spawnTime) * 1000f : -1f;

            var record = new TrialRecord
            {
                trialNumber = trialNum,
                level = level,
                stimulusType = type.ToString(),
                spawnTimestamp = spawnTime,
                responseTimestamp = responseTime,
                reactionTimeMs = rt,
                outcome = outcome.ToString(),
                stimulusDurationMs = durationMs,
                spawnPosition = pos
            };

            currentSession.trials.Add(record);

            switch (outcome)
            {
                case TrialOutcome.Hit:
                    currentSession.hits++;
                    break;
                case TrialOutcome.Omission:
                    currentSession.omissions++;
                    break;
                case TrialOutcome.Commission:
                    currentSession.commissions++;
                    break;
                case TrialOutcome.CorrectRejection:
                    currentSession.correctRejections++;
                    break;
                case TrialOutcome.DistractorTap:
                    currentSession.distractorTaps++;
                    break;
                case TrialOutcome.Anticipation:
                    currentSession.anticipations++;
                    break;
            }
        }

        public SessionTelemetry FinalizeSession(float baseScore)
        {
            currentSession.totalTrials = currentSession.trials.Count;
            currentSession.score = baseScore;

            // Calcular tiempo medio de reacción para aciertos válidos
            float sumRT = 0f;
            int validHits = 0;
            foreach (var t in currentSession.trials)
            {
                if (t.outcome == TrialOutcome.Hit.ToString() && t.reactionTimeMs >= 150f)
                {
                    sumRT += t.reactionTimeMs;
                    validHits++;
                }
            }
            currentSession.meanReactionTimeMs = validHits > 0 ? (sumRT / validHits) : 0f;

            // Calcular estrellas (1 a 3) basado en precisión de aciertos y control inhibitorio
            int targetTrials = currentSession.hits + currentSession.omissions;
            float hitRate = targetTrials > 0 ? ((float)currentSession.hits / targetTrials) : 0f;
            int nogoTrials = currentSession.commissions + currentSession.correctRejections;
            float inhibitionRate = nogoTrials > 0 ? ((float)currentSession.correctRejections / nogoTrials) : 1f;

            float combinedScore = (hitRate * 0.6f) + (inhibitionRate * 0.4f);
            if (combinedScore >= 0.8f) currentSession.starsEarned = 3;
            else if (combinedScore >= 0.55f) currentSession.starsEarned = 2;
            else currentSession.starsEarned = 1;

            SaveSessionLocally();
            return currentSession;
        }

        private void SaveSessionLocally()
        {
            try
            {
                string json = JsonUtility.ToJson(currentSession, true);
                string path = Path.Combine(Application.persistentDataPath, $"session_{currentSession.sessionId}.json");
                File.WriteAllText(path, json);
                Debug.Log($"[TelemetryManager] Telemetría guardada en: {path}");
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[TelemetryManager] Error al guardar telemetría local: {ex.Message}");
            }
        }

        public SessionTelemetry GetCurrentSession() => currentSession;
    }
}
