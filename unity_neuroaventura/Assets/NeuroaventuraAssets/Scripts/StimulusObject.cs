using System;
using System.Collections;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem;

namespace Neuroaventura.WhaleLookout
{
    [RequireComponent(typeof(Collider2D))]
    public class StimulusObject : MonoBehaviour, IPointerDownHandler
    {
        [Header("Stimulus Configuration")]
        [SerializeField] private StimulusType stimulusType = StimulusType.Target;
        [SerializeField] private SpriteRenderer spriteRenderer;

        private float spawnTime;
        private float lifeDuration;
        private bool isInteracted = false;
        private Action<StimulusObject, TrialOutcome, float> onCompletedCallback;
        private Vector3 initialScale;
        private Vector3 startPosition;
        private Vector3 peakPosition;
        private Collider2D hitCollider;

        private void Awake()
        {
            hitCollider = GetComponent<Collider2D>();
            if (spriteRenderer == null)
            {
                spriteRenderer = GetComponentInChildren<SpriteRenderer>();
            }
            initialScale = transform.localScale;
        }

        private void Update()
        {
            if (isInteracted || hitCollider == null || Touchscreen.current == null)
            {
                return;
            }

            var primaryTouch = Touchscreen.current.primaryTouch;
            if (!primaryTouch.press.wasPressedThisFrame)
            {
                return;
            }

            var mainCamera = Camera.main;
            if (mainCamera == null)
            {
                return;
            }

            Vector2 screenPosition = primaryTouch.position.ReadValue();
            Vector2 worldPosition = mainCamera.ScreenToWorldPoint(screenPosition);
            if (hitCollider.OverlapPoint(worldPosition))
            {
                HandleTap();
            }
        }

        public void Initialize(StimulusType type, float duration, Sprite sprite, Color tint, Action<StimulusObject, TrialOutcome, float> callback)
        {
            stimulusType = type;
            lifeDuration = duration;
            onCompletedCallback = callback;
            isInteracted = false;
            spawnTime = Time.time;

            if (spriteRenderer != null)
            {
                if (sprite != null) spriteRenderer.sprite = sprite;
                spriteRenderer.color = tint;
            }

            transform.localScale = initialScale;
            startPosition = transform.position;
            peakPosition = startPosition + new Vector3(0f, 1.2f, 0f);

            StopAllCoroutines();
            StartCoroutine(JumpAnimationRoutine());
        }

        private IEnumerator JumpAnimationRoutine()
        {
            float elapsed = 0f;
            float halfDuration = lifeDuration * 0.5f;

            // Fase 1: Salto / Asomarse (Curva suave hacia arriba)
            while (elapsed < halfDuration)
            {
                if (isInteracted) yield break;
                elapsed += Time.deltaTime;
                float t = Mathf.Clamp01(elapsed / halfDuration);
                // Easing cuadrático de subida
                float easeOut = Mathf.Sin(t * Mathf.PI * 0.5f);
                transform.position = Vector3.Lerp(startPosition, peakPosition, easeOut);
                yield return null;
            }

            // Breve espera en el punto máximo
            yield return new WaitForSeconds(0.1f);

            // Fase 2: Inmersión (Descenso suave de vuelta al agua)
            float descendElapsed = 0f;
            float descendDuration = Mathf.Max(0.2f, lifeDuration - halfDuration - 0.1f);
            while (descendElapsed < descendDuration)
            {
                if (isInteracted) yield break;
                descendElapsed += Time.deltaTime;
                float t = Mathf.Clamp01(descendElapsed / descendDuration);
                float easeIn = 1f - Mathf.Cos(t * Mathf.PI * 0.5f);
                transform.position = Vector3.Lerp(peakPosition, startPosition, easeIn);
                yield return null;
            }

            if (!isInteracted)
            {
                Expire();
            }
        }

        public void OnPointerDown(PointerEventData eventData)
        {
            HandleTap();
        }

        private void OnMouseDown()
        {
            // Soporte fallback si no hay EventSystem con Physics2DRaycaster
            HandleTap();
        }

        public void HandleTap()
        {
            if (isInteracted) return;
            isInteracted = true;

            float tapTime = Time.time;
            float rtMs = (tapTime - spawnTime) * 1000f;

            TrialOutcome outcome;
            if (rtMs < 150f)
            {
                outcome = TrialOutcome.Anticipation;
            }
            else if (stimulusType == StimulusType.Target)
            {
                outcome = TrialOutcome.Hit;
            }
            else if (stimulusType == StimulusType.NoGo)
            {
                outcome = TrialOutcome.Commission;
            }
            else
            {
                outcome = TrialOutcome.DistractorTap;
            }

            StartCoroutine(TapFeedbackRoutine(outcome, tapTime));
        }

        private IEnumerator TapFeedbackRoutine(TrialOutcome outcome, float tapTime)
        {
            // Efecto visual: feedback según el tipo
            float animDuration = 0.25f;
            float elapsed = 0f;

            Vector3 baseScale = transform.localScale;
            Color baseColor = spriteRenderer != null ? spriteRenderer.color : Color.white;

            while (elapsed < animDuration)
            {
                elapsed += Time.deltaTime;
                float t = elapsed / animDuration;

                if (outcome == TrialOutcome.Hit)
                {
                    // Acierto: Brinco alegre y desvanecimiento
                    float scaleFactor = 1f + 0.25f * Mathf.Sin(t * Mathf.PI);
                    transform.localScale = baseScale * scaleFactor;
                }
                else
                {
                    // Error: Sacudida horizontal (shake)
                    float shake = Mathf.Sin(t * Mathf.PI * 8f) * 0.15f;
                    transform.position = new Vector3(startPosition.x + shake, transform.position.y, transform.position.z);
                }

                yield return null;
            }

            onCompletedCallback?.Invoke(this, outcome, tapTime);
            gameObject.SetActive(false);
        }

        private void Expire()
        {
            if (isInteracted) return;
            isInteracted = true;

            TrialOutcome outcome;
            if (stimulusType == StimulusType.Target)
            {
                outcome = TrialOutcome.Omission;
            }
            else if (stimulusType == StimulusType.NoGo)
            {
                outcome = TrialOutcome.CorrectRejection;
            }
            else
            {
                outcome = TrialOutcome.CorrectRejection;
            }

            onCompletedCallback?.Invoke(this, outcome, -1f);
            gameObject.SetActive(false);
        }

        public StimulusType GetStimulusType() => stimulusType;
        public float GetSpawnTime() => spawnTime;
        public float GetLifeDuration() => lifeDuration;
    }
}
