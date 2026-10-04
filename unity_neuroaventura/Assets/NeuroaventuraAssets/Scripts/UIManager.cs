using System;
using UnityEngine;
using UnityEngine.UI;

namespace Neuroaventura.WhaleLookout
{
    public class UIManager : MonoBehaviour
    {
        public static UIManager Instance { get; private set; }

        [Header("Panels")]
        [SerializeField] private GameObject instructionsPanel;
        [SerializeField] private GameObject hudPanel;
        [SerializeField] private GameObject pausePanel;
        [SerializeField] private GameObject resultsPanel;

        [Header("Instructions Elements")]
        [SerializeField] private Button startButton;

        [Header("HUD Elements")]
        [SerializeField] private Text levelText;
        [SerializeField] private Text progressText;
        [SerializeField] private Text scoreText;
        [SerializeField] private Button pauseButton;
        [SerializeField] private Image[] hudStars;

        [Header("Pause Elements")]
        [SerializeField] private Button resumeButton;
        [SerializeField] private Button restartButton;

        [Header("Results Elements")]
        [SerializeField] private Text resultsTitleText;
        [SerializeField] private Text resultsFeedbackText;
        [SerializeField] private Image[] resultStars;
        [SerializeField] private Button nextLevelButton;
        [SerializeField] private Button retryButton;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
        }

        public void ShowInstructions(Action onStartClicked)
        {
            HideAllPanels();
            if (instructionsPanel != null) instructionsPanel.SetActive(true);
            if (startButton != null)
            {
                startButton.onClick.RemoveAllListeners();
                if (onStartClicked != null) startButton.onClick.AddListener(() => onStartClicked());
            }
        }

        public void ShowHUD()
        {
            HideAllPanels();
            if (hudPanel != null) hudPanel.SetActive(true);
        }

        public void UpdateHUD(int currentTrial, int totalTrials, int level, float score)
        {
            if (levelText != null) levelText.text = $"Nivel {level}";
            if (progressText != null) progressText.text = $"{currentTrial} / {totalTrials}";
            if (scoreText != null) scoreText.text = $"Puntos: {Mathf.RoundToInt(score)}";
        }

        public void ShowPause(bool isPaused)
        {
            if (pausePanel != null) pausePanel.SetActive(isPaused);
        }

        public void SetupPauseHandlers(Action onTogglePause, Action onResume, Action onRestart)
        {
            if (pauseButton != null)
            {
                pauseButton.onClick.RemoveAllListeners();
                if (onTogglePause != null) pauseButton.onClick.AddListener(() => onTogglePause());
            }
            if (resumeButton != null)
            {
                resumeButton.onClick.RemoveAllListeners();
                if (onResume != null) resumeButton.onClick.AddListener(() => onResume());
            }
            if (restartButton != null)
            {
                restartButton.onClick.RemoveAllListeners();
                if (onRestart != null) restartButton.onClick.AddListener(() => onRestart());
            }
        }

        public void ShowResults(int starsEarned, float meanRT, int hits, int omissions, int commissions, bool hasNextLevel, Action onNext, Action onRetry)
        {
            HideAllPanels();
            if (resultsPanel != null) resultsPanel.SetActive(true);

            if (resultsTitleText != null)
            {
                resultsTitleText.text = starsEarned >= 2 ? "¡Gran Observación Marina!" : "¡Buen Intento Explorador!";
            }

            if (resultsFeedbackText != null)
            {
                string msg = $"¡Completaste el avistamiento!\nAciertos: {hits}\n";
                if (meanRT > 0) msg += $"Tiempo de Reacción: {Mathf.RoundToInt(meanRT)} ms\n";
                if (starsEarned == 3) msg += "¡Reflejos impecables de capitán!";
                else if (starsEarned == 2) msg += "¡Muy buena atención al mar!";
                else msg += "¡Sigue practicando para avistar más ballenas!";
                resultsFeedbackText.text = msg;
            }

            if (resultStars != null)
            {
                for (int i = 0; i < resultStars.Length; i++)
                {
                    if (resultStars[i] != null)
                    {
                        resultStars[i].color = (i < starsEarned) ? new Color(1f, 0.85f, 0.2f, 1f) : new Color(0.3f, 0.3f, 0.3f, 0.5f);
                    }
                }
            }

            if (nextLevelButton != null)
            {
                nextLevelButton.gameObject.SetActive(hasNextLevel && starsEarned >= 2);
                nextLevelButton.onClick.RemoveAllListeners();
                if (onNext != null) nextLevelButton.onClick.AddListener(() => onNext());
            }

            if (retryButton != null)
            {
                retryButton.onClick.RemoveAllListeners();
                if (onRetry != null) retryButton.onClick.AddListener(() => onRetry());
            }
        }

        private void HideAllPanels()
        {
            if (instructionsPanel != null) instructionsPanel.SetActive(false);
            if (hudPanel != null) hudPanel.SetActive(false);
            if (pausePanel != null) pausePanel.SetActive(false);
            if (resultsPanel != null) resultsPanel.SetActive(false);
        }
    }
}
