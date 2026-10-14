using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

namespace Neuroaventura.WhaleLookout
{
    public class WhaleSpawner : MonoBehaviour
    {
        [Header("Prefabs & Visuals")]
        [SerializeField] private GameObject stimulusPrefab;
        [SerializeField] private Sprite targetSprite;
        [SerializeField] private Sprite noGoSprite;
        [SerializeField] private Sprite distractorSprite;

        [Header("Spawn Points / Area")]
        [SerializeField] private Transform[] spawnPoints;
        [SerializeField] private Vector2 areaMin = new Vector2(-6f, -2.5f);
        [SerializeField] private Vector2 areaMax = new Vector2(6f, 1.0f);

        [Header("Audio Clips")]
        [SerializeField] private AudioClip splashSound;
        [SerializeField] private AudioClip chimeSound;
        [SerializeField] private AudioClip warningSound;

        private AudioSource audioSource;
        private List<StimulusObject> stimulusPool = new List<StimulusObject>();
        private int currentTrialIndex = 0;
        private LevelConfig currentConfig;
        private Coroutine activeWaveRoutine;

        public event Action<int, int> OnTrialProgressUpdated; // current, total
        public event Action OnAllTrialsCompleted;

        private void Awake()
        {
            audioSource = GetComponent<AudioSource>();
            if (audioSource == null) audioSource = gameObject.AddComponent<AudioSource>();
        }

        public void InitializeLevel(LevelConfig config)
        {
            currentConfig = config;
            currentTrialIndex = 0;
        }

        public void StartWave()
        {
            if (activeWaveRoutine != null) StopCoroutine(activeWaveRoutine);
            activeWaveRoutine = StartCoroutine(SpawnSequenceRoutine());
        }

        public void StopWave()
        {
            if (activeWaveRoutine != null)
            {
                StopCoroutine(activeWaveRoutine);
                activeWaveRoutine = null;
            }
            // Desactivar cualquier estímulo activo
            foreach (var s in stimulusPool)
            {
                if (s != null && s.gameObject.activeInHierarchy) s.gameObject.SetActive(false);
            }
        }

        private IEnumerator SpawnSequenceRoutine()
        {
            // Pequeña pausa inicial de concentración
            yield return new WaitForSeconds(1.0f);

            while (currentTrialIndex < currentConfig.totalTrials)
            {
                currentTrialIndex++;
                OnTrialProgressUpdated?.Invoke(currentTrialIndex, currentConfig.totalTrials);

                // Determinar tipo de estímulo según ratios del nivel
                StimulusType nextType = ChooseStimulusType(currentConfig);
                Vector3 spawnPos = GetRandomSpawnPosition();

                // Obtener o instanciar objeto
                StimulusObject stim = GetStimulusInstance(spawnPos);

                // Configurar apariencia
                Sprite chosenSprite = targetSprite;
                Color tint = Color.white;

                if (nextType == StimulusType.Target)
                {
                    chosenSprite = targetSprite;
                    tint = Color.white;
                }
                else if (nextType == StimulusType.NoGo)
                {
                    chosenSprite = noGoSprite != null ? noGoSprite : targetSprite;
                    // Si no hay sprite NoGo específico, se tiñe de advertencia / silueta gris
                    tint = new Color(0.85f, 0.45f, 0.35f, 1f);
                }
                else // Distractor
                {
                    chosenSprite = distractorSprite != null ? distractorSprite : targetSprite;
                    tint = new Color(0.95f, 0.85f, 0.4f, 0.9f);
                }

                // Reproducir sonido de chapoteo
                if (splashSound != null && audioSource != null)
                {
                    audioSource.PlayOneShot(splashSound, 0.8f);
                }

                stim.gameObject.SetActive(true);
                bool trialFinished = false;

                stim.Initialize(nextType, currentConfig.stimulusDuration, chosenSprite, tint, (obj, outcome, responseTime) =>
                {
                    trialFinished = true;
                    HandleTrialOutcome(nextType, outcome, obj.GetSpawnTime(), responseTime, obj.transform.position);
                });

                // Esperar a que el estímulo actual termine su interacción o expire
                while (!trialFinished)
                {
                    yield return null;
                }

                // Intervalo entre estímulos (ISI) aleatorizado
                float isi = UnityEngine.Random.Range(currentConfig.minInterStimulusInterval, currentConfig.maxInterStimulusInterval);
                yield return new WaitForSeconds(isi);
            }

            activeWaveRoutine = null;
            OnAllTrialsCompleted?.Invoke();
        }

        private StimulusType ChooseStimulusType(LevelConfig config)
        {
            float rand = UnityEngine.Random.value;
            if (rand < config.targetRatio)
            {
                return StimulusType.Target;
            }
            else if (rand < config.targetRatio + config.noGoRatio)
            {
                return StimulusType.NoGo;
            }
            else
            {
                return StimulusType.Distractor;
            }
        }

        private Vector3 GetRandomSpawnPosition()
        {
            if (spawnPoints != null && spawnPoints.Length > 0)
            {
                int idx = UnityEngine.Random.Range(0, spawnPoints.Length);
                return spawnPoints[idx].position;
            }

            float x = UnityEngine.Random.Range(areaMin.x, areaMax.x);
            float y = UnityEngine.Random.Range(areaMin.y, areaMax.y);
            return new Vector3(x, y, 0f);
        }

        private StimulusObject GetStimulusInstance(Vector3 pos)
        {
            foreach (var s in stimulusPool)
            {
                if (s != null && !s.gameObject.activeInHierarchy)
                {
                    s.transform.position = pos;
                    return s;
                }
            }

            GameObject go;
            if (stimulusPrefab != null)
            {
                go = Instantiate(stimulusPrefab, pos, Quaternion.identity, transform);
            }
            else
            {
                // Fallback procedural si no hay prefab asignado
                go = new GameObject("Stimulus_Instance");
                go.transform.position = pos;
                go.transform.SetParent(transform);
                var sr = go.AddComponent<SpriteRenderer>();
                sr.sortingOrder = 10;
                var col = go.AddComponent<CircleCollider2D>();
                col.radius = 1.3f;
                go.AddComponent<StimulusObject>();
            }

            var stimulusComp = go.GetComponent<StimulusObject>();
            stimulusPool.Add(stimulusComp);
            return stimulusComp;
        }

        private void HandleTrialOutcome(StimulusType type, TrialOutcome outcome, float spawnTime, float responseTime, Vector3 position)
        {
            // Efecto auditivo según outcome
            if (audioSource != null)
            {
                if (outcome == TrialOutcome.Hit && chimeSound != null)
                {
                    audioSource.PlayOneShot(chimeSound, 1.0f);
                }
                else if ((outcome == TrialOutcome.Commission || outcome == TrialOutcome.DistractorTap) && warningSound != null)
                {
                    audioSource.PlayOneShot(warningSound, 0.7f);
                }
            }

            // Puntuación dinámica en GameManager
            if (GameManager.Instance != null)
            {
                if (outcome == TrialOutcome.Hit)
                {
                    float rt = (responseTime > 0) ? (responseTime - spawnTime) * 1000f : 1000f;
                    float bonus = Mathf.Clamp(400f - rt * 0.2f, 0f, 50f);
                    GameManager.Instance.AddScore(100f + bonus);
                }
                else if (outcome == TrialOutcome.CorrectRejection)
                {
                    GameManager.Instance.AddScore(50f);
                }
            }

            // Registrar en telemetría
            if (TelemetryManager.Instance != null)
            {
                TelemetryManager.Instance.RecordTrial(
                    currentTrialIndex,
                    currentConfig.levelNumber,
                    type,
                    spawnTime,
                    responseTime,
                    currentConfig.stimulusDuration * 1000f,
                    new Vector2(position.x, position.y),
                    outcome
                );
            }
        }
    }
}
