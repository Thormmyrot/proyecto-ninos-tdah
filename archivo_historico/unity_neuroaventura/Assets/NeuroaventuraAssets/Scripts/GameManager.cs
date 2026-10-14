using System.Collections;
using UnityEngine;

namespace Neuroaventura.WhaleLookout
{
    public class GameManager : MonoBehaviour
    {
        public static GameManager Instance { get; private set; }

        [Header("References")]
        [SerializeField] private WhaleSpawner whaleSpawner;
        [SerializeField] private UIManager uiManager;
        [SerializeField] private TelemetryManager telemetryManager;

        [Header("Game Configuration")]
        [SerializeField] private int currentLevel = 1;
        [SerializeField] private const int MaxLevels = 5;

        private float currentScore = 0f;
        private bool isPaused = false;
        private LevelConfig activeConfig;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
        }

        private void Start()
        {
            if (uiManager == null) uiManager = FindFirstObjectByType<UIManager>();
            if (whaleSpawner == null) whaleSpawner = FindFirstObjectByType<WhaleSpawner>();
            if (telemetryManager == null) telemetryManager = FindFirstObjectByType<TelemetryManager>();

            if (whaleSpawner != null)
            {
                whaleSpawner.OnTrialProgressUpdated += HandleTrialProgress;
                whaleSpawner.OnAllTrialsCompleted += HandleLevelCompleted;
            }

            if (uiManager != null)
            {
                uiManager.SetupPauseHandlers(
                    onTogglePause: () => TogglePause(),
                    onResume: () => ResumeGame(),
                    onRestart: () => RestartCurrentLevel()
                );
            }

            ShowLevelInstructions();
        }

        public void ShowLevelInstructions()
        {
            activeConfig = LevelConfig.GetDefault(currentLevel);
            if (telemetryManager != null) telemetryManager.StartNewSession(currentLevel);

            if (uiManager != null)
            {
                uiManager.ShowInstructions(() => StartGameSession());
            }
            else
            {
                StartGameSession();
            }
        }

        public void StartGameSession()
        {
            currentScore = 0f;
            if (uiManager != null)
            {
                uiManager.ShowHUD();
                uiManager.UpdateHUD(0, activeConfig.totalTrials, currentLevel, currentScore);
            }

            if (whaleSpawner != null)
            {
                whaleSpawner.InitializeLevel(activeConfig);
                whaleSpawner.StartWave();
            }
        }

        private void HandleTrialProgress(int current, int total)
        {
            if (uiManager != null)
            {
                uiManager.UpdateHUD(current, total, currentLevel, currentScore);
            }
        }

        private void HandleLevelCompleted()
        {
            StartCoroutine(LevelCompletedRoutine());
        }

        private IEnumerator LevelCompletedRoutine()
        {
            yield return new WaitForSeconds(0.8f);

            SessionTelemetry telemetry = null;
            if (telemetryManager != null)
            {
                telemetry = telemetryManager.FinalizeSession(currentScore);
            }

            int stars = telemetry != null ? telemetry.starsEarned : 2;
            float meanRT = telemetry != null ? telemetry.meanReactionTimeMs : 0f;
            int hits = telemetry != null ? telemetry.hits : 0;
            int omissions = telemetry != null ? telemetry.omissions : 0;
            int commissions = telemetry != null ? telemetry.commissions : 0;

            bool hasNext = currentLevel < MaxLevels;

            if (uiManager != null)
            {
                uiManager.ShowResults(
                    stars,
                    meanRT,
                    hits,
                    omissions,
                    commissions,
                    hasNext,
                    onNext: () =>
                    {
                        currentLevel++;
                        ShowLevelInstructions();
                    },
                    onRetry: () =>
                    {
                        ShowLevelInstructions();
                    }
                );
            }
        }

        public void AddScore(float points)
        {
            currentScore += points;
            if (uiManager != null && activeConfig != null)
            {
                var session = telemetryManager != null ? telemetryManager.GetCurrentSession() : null;
                int currentTrial = session != null ? session.trials.Count : 0;
                uiManager.UpdateHUD(currentTrial, activeConfig.totalTrials, currentLevel, currentScore);
            }
        }

        public void TogglePause()
        {
            isPaused = !isPaused;
            Time.timeScale = isPaused ? 0f : 1f;
            if (uiManager != null)
            {
                uiManager.ShowPause(isPaused);
            }
        }

        public void ResumeGame()
        {
            if (isPaused) TogglePause();
        }

        public void RestartCurrentLevel()
        {
            if (isPaused) TogglePause();
            if (whaleSpawner != null) whaleSpawner.StopWave();
            ShowLevelInstructions();
        }
    }
}
