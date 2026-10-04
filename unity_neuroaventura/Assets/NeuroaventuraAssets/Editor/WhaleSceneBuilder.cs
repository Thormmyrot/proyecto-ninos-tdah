#if UNITY_EDITOR
using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.UI;
using UnityEngine.EventSystems;

namespace Neuroaventura.WhaleLookout.EditorScripts
{
    public static class WhaleSceneBuilder
    {
        private const string ScenePath = "Assets/NeuroaventuraAssets/Scenes/WhaleLookoutScene.unity";

        [MenuItem("Neuroaventura/Build Whale Lookout Scene")]
        public static void BuildScene()
        {
            Debug.Log("[WhaleSceneBuilder] Iniciando construcción automatizada de WhaleLookoutScene...");

            // 1. Crear nueva escena vacía
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            // 2. Main Camera
            var camObj = new GameObject("Main Camera");
            var cam = camObj.AddComponent<Camera>();
            camObj.tag = "MainCamera";
            cam.orthographic = true;
            cam.orthographicSize = 5f;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.11f, 0.32f, 0.46f, 1f); // Azul marino profundo
            camObj.transform.position = new Vector3(0, 0, -10);
            camObj.AddComponent<AudioListener>();

            // 3. EventSystem
            var eventSysObj = new GameObject("EventSystem");
            eventSysObj.AddComponent<EventSystem>();
            eventSysObj.AddComponent<StandaloneInputModule>();

            EnsureSpriteImport("Assets/NeuroaventuraAssets/Sprites/whale_boat_open_sea_bg.jpg");
            EnsureSpriteImport("Assets/NeuroaventuraAssets/Sprites/whale-humpback-sprite-v2.png");

            // 4. Background
            var bgObj = new GameObject("Background_Sea");
            var bgSr = bgObj.AddComponent<SpriteRenderer>();
            bgSr.sortingOrder = -10;
            var bgTexture = AssetDatabase.LoadAssetAtPath<Sprite>("Assets/NeuroaventuraAssets/Sprites/whale_boat_open_sea_bg.jpg");
            if (bgTexture != null)
            {
                bgSr.sprite = bgTexture;
                // Escalar fondo para cubrir 16:9 / 1280x800 a tamaño ortográfico 5
                bgObj.transform.localScale = new Vector3(1.4f, 1.4f, 1f);
            }
            bgObj.transform.position = new Vector3(0, 0.5f, 0);

            // 5. Manager Master Object
            var managersObj = new GameObject("--- MANAGERS ---");

            var telemetryObj = new GameObject("TelemetryManager");
            telemetryObj.transform.SetParent(managersObj.transform);
            var telemetry = telemetryObj.AddComponent<TelemetryManager>();

            var spawnerObj = new GameObject("WhaleSpawner");
            spawnerObj.transform.SetParent(managersObj.transform);
            var spawner = spawnerObj.AddComponent<WhaleSpawner>();

            // Asignar Sprites y Sonidos al Spawner
            var whaleSprite = AssetDatabase.LoadAssetAtPath<Sprite>("Assets/NeuroaventuraAssets/Sprites/whale-humpback-sprite-v2.png");
            var splashAudio = AssetDatabase.LoadAssetAtPath<AudioClip>("Assets/NeuroaventuraAssets/Audio/splash.wav");
            var chimeAudio = AssetDatabase.LoadAssetAtPath<AudioClip>("Assets/NeuroaventuraAssets/Audio/chime.wav");
            var warningAudio = AssetDatabase.LoadAssetAtPath<AudioClip>("Assets/NeuroaventuraAssets/Audio/warning.wav");

            // Crear puntos de spawn
            var spawnPointsHolder = new GameObject("SpawnPoints");
            spawnPointsHolder.transform.SetParent(spawnerObj.transform);

            Vector2[] spawnCoords = new Vector2[]
            {
                new Vector2(-5.0f, -1.2f),
                new Vector2(-2.5f, -0.5f),
                new Vector2(0.0f, -1.5f),
                new Vector2(2.5f, -0.6f),
                new Vector2(5.0f, -1.3f)
            };

            Transform[] spawnTransforms = new Transform[spawnCoords.Length];
            for (int i = 0; i < spawnCoords.Length; i++)
            {
                var pt = new GameObject($"SpawnPoint_{i + 1}");
                pt.transform.position = new Vector3(spawnCoords[i].x, spawnCoords[i].y, 0);
                pt.transform.SetParent(spawnPointsHolder.transform);
                spawnTransforms[i] = pt.transform;
            }

            // Asignar serializables con SerializedObject
            SerializedObject spawnerSO = new SerializedObject(spawner);
            spawnerSO.FindProperty("targetSprite").objectReferenceValue = whaleSprite;
            spawnerSO.FindProperty("splashSound").objectReferenceValue = splashAudio;
            spawnerSO.FindProperty("chimeSound").objectReferenceValue = chimeAudio;
            spawnerSO.FindProperty("warningSound").objectReferenceValue = warningAudio;

            SerializedProperty spawnPtsProp = spawnerSO.FindProperty("spawnPoints");
            spawnPtsProp.arraySize = spawnTransforms.Length;
            for (int i = 0; i < spawnTransforms.Length; i++)
            {
                spawnPtsProp.GetArrayElementAtIndex(i).objectReferenceValue = spawnTransforms[i];
            }
            spawnerSO.ApplyModifiedProperties();

            // 6. UI Canvas
            var canvasObj = new GameObject("Canvas_UI");
            var canvas = canvasObj.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            var scaler = canvasObj.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1280, 800);
            scaler.matchWidthOrHeight = 0.5f;
            canvasObj.AddComponent<GraphicRaycaster>();

            var uiMgrObj = new GameObject("UIManager");
            uiMgrObj.transform.SetParent(managersObj.transform);
            var uiMgr = uiMgrObj.AddComponent<UIManager>();

            // Paneles UI
            var instructionsPanel = CreatePanel(canvasObj.transform, "InstructionsPanel", new Color(0.08f, 0.22f, 0.35f, 0.92f));
            var hudPanel = CreatePanel(canvasObj.transform, "HUDPanel", Color.clear);
            var pausePanel = CreatePanel(canvasObj.transform, "PausePanel", new Color(0.05f, 0.15f, 0.25f, 0.88f));
            var resultsPanel = CreatePanel(canvasObj.transform, "ResultsPanel", new Color(0.08f, 0.25f, 0.38f, 0.95f));

            // Setup UI Manager Fields
            SerializedObject uiSO = new SerializedObject(uiMgr);
            uiSO.FindProperty("instructionsPanel").objectReferenceValue = instructionsPanel;
            uiSO.FindProperty("hudPanel").objectReferenceValue = hudPanel;
            uiSO.FindProperty("pausePanel").objectReferenceValue = pausePanel;
            uiSO.FindProperty("resultsPanel").objectReferenceValue = resultsPanel;

            // Elementos HUD
            var levelTxtObj = CreateText(hudPanel.transform, "LevelText", "Nivel 1", 32, TextAnchor.UpperLeft, new Vector2(40, -40), new Vector2(300, 60));
            var progressTxtObj = CreateText(hudPanel.transform, "ProgressText", "0 / 12", 30, TextAnchor.UpperCenter, new Vector2(0, -40), new Vector2(300, 60));
            var scoreTxtObj = CreateText(hudPanel.transform, "ScoreText", "Puntos: 0", 30, TextAnchor.UpperRight, new Vector2(-40, -40), new Vector2(300, 60));

            uiSO.FindProperty("levelText").objectReferenceValue = levelTxtObj.GetComponent<Text>();
            uiSO.FindProperty("progressText").objectReferenceValue = progressTxtObj.GetComponent<Text>();
            uiSO.FindProperty("scoreText").objectReferenceValue = scoreTxtObj.GetComponent<Text>();

            // Elementos Instructions
            CreateText(instructionsPanel.transform, "Title", "¡MIRADOR DE BALLENAS!", 44, TextAnchor.MiddleCenter, new Vector2(0, 160), new Vector2(800, 80));
            CreateText(instructionsPanel.transform, "Body", "¡Hola explorador marino!\n\nObserva el mar atentamente.\nToca a las ballenas jorobadas cuando salten a la superficie.\n¡Ten cuidado de no tocar animales distractores ni señales de advertencia!", 26, TextAnchor.MiddleCenter, new Vector2(0, 20), new Vector2(800, 180));
            var startBtn = CreateButton(instructionsPanel.transform, "StartButton", "¡ZARPAR!", new Vector2(0, -150), new Vector2(260, 70), new Color(0.18f, 0.72f, 0.38f));

            // Elementos Results
            var resTitle = CreateText(resultsPanel.transform, "ResultsTitle", "¡Gran Observación Marina!", 44, TextAnchor.MiddleCenter, new Vector2(0, 160), new Vector2(800, 80));
            var resFeedback = CreateText(resultsPanel.transform, "ResultsFeedback", "¡Completaste el avistamiento!\nReflejos impecables.", 28, TextAnchor.MiddleCenter, new Vector2(0, 10), new Vector2(700, 180));
            var nextBtn = CreateButton(resultsPanel.transform, "NextButton", "SIGUIENTE NIVEL", new Vector2(160, -160), new Vector2(260, 65), new Color(0.18f, 0.72f, 0.38f));
            var retryBtn = CreateButton(resultsPanel.transform, "RetryButton", "REPETIR", new Vector2(-160, -160), new Vector2(220, 65), new Color(0.24f, 0.55f, 0.85f));

            uiSO.FindProperty("resultsTitleText").objectReferenceValue = resTitle.GetComponent<Text>();
            uiSO.FindProperty("resultsFeedbackText").objectReferenceValue = resFeedback.GetComponent<Text>();
            uiSO.FindProperty("nextLevelButton").objectReferenceValue = nextBtn.GetComponent<Button>();
            uiSO.FindProperty("retryButton").objectReferenceValue = retryBtn.GetComponent<Button>();

            uiSO.ApplyModifiedProperties();

            // 7. GameManager
            var gmObj = new GameObject("GameManager");
            gmObj.transform.SetParent(managersObj.transform);
            var gm = gmObj.AddComponent<GameManager>();

            SerializedObject gmSO = new SerializedObject(gm);
            gmSO.FindProperty("whaleSpawner").objectReferenceValue = spawner;
            gmSO.FindProperty("uiManager").objectReferenceValue = uiMgr;
            gmSO.FindProperty("telemetryManager").objectReferenceValue = telemetry;
            gmSO.ApplyModifiedProperties();

            // Configurar botón Start para iniciar
            startBtn.GetComponent<Button>().onClick.AddListener(() =>
            {
                gm.StartGameSession();
            });

            // 8. Guardar escena
            string dir = Path.GetDirectoryName(ScenePath);
            if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);

            EditorSceneManager.SaveScene(scene, ScenePath);
            Debug.Log($"[WhaleSceneBuilder] ¡Escena guardada exitosamente en {ScenePath}!");

            // 9. Registrar escena en Build Settings
            AddSceneToBuildSettings(ScenePath);
        }

        private static GameObject CreatePanel(Transform parent, string name, Color color)
        {
            var panelObj = new GameObject(name);
            panelObj.transform.SetParent(parent, false);
            var rect = panelObj.AddComponent<RectTransform>();
            rect.anchorMin = Vector2.zero;
            rect.anchorMax = Vector2.one;
            rect.offsetMin = Vector2.zero;
            rect.offsetMax = Vector2.zero;
            var img = panelObj.AddComponent<Image>();
            img.color = color;
            return panelObj;
        }

        private static GameObject CreateText(Transform parent, string name, string text, int fontSize, TextAnchor alignment, Vector2 anchoredPos, Vector2 size)
        {
            var textObj = new GameObject(name);
            textObj.transform.SetParent(parent, false);
            var rect = textObj.AddComponent<RectTransform>();
            rect.anchoredPosition = anchoredPos;
            rect.sizeDelta = size;

            var txt = textObj.AddComponent<Text>();
            txt.text = text;
            txt.fontSize = fontSize;
            txt.alignment = alignment;
            txt.color = Color.white;
            txt.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            return textObj;
        }

        private static GameObject CreateButton(Transform parent, string name, string label, Vector2 anchoredPos, Vector2 size, Color bgColor)
        {
            var btnObj = new GameObject(name);
            btnObj.transform.SetParent(parent, false);
            var rect = btnObj.AddComponent<RectTransform>();
            rect.anchoredPosition = anchoredPos;
            rect.sizeDelta = size;

            var img = btnObj.AddComponent<Image>();
            img.color = bgColor;

            var btn = btnObj.AddComponent<Button>();
            var colors = btn.colors;
            colors.highlightedColor = bgColor * 1.15f;
            colors.pressedColor = bgColor * 0.85f;
            btn.colors = colors;

            var textObj = CreateText(btnObj.transform, "Label", label, 24, TextAnchor.MiddleCenter, Vector2.zero, size);
            var txt = textObj.GetComponent<Text>();
            txt.color = Color.white;
            txt.fontStyle = FontStyle.Bold;

            return btnObj;
        }

        private static void EnsureSpriteImport(string assetPath)
        {
            var importer = AssetImporter.GetAtPath(assetPath) as TextureImporter;
            if (importer != null && importer.textureType != TextureImporterType.Sprite)
            {
                importer.textureType = TextureImporterType.Sprite;
                importer.SaveAndReimport();
                Debug.Log($"[WhaleSceneBuilder] Textura configurada como Sprite: {assetPath}");
            }
        }

        private static void AddSceneToBuildSettings(string scenePath)
        {
            var currentScenes = EditorBuildSettings.scenes;
            foreach (var s in currentScenes)
            {
                if (s.path == scenePath) return;
            }

            var newScenes = new EditorBuildSettingsScene[currentScenes.Length + 1];
            newScenes[0] = new EditorBuildSettingsScene(scenePath, true);
            for (int i = 0; i < currentScenes.Length; i++)
            {
                newScenes[i + 1] = currentScenes[i];
            }
            EditorBuildSettings.scenes = newScenes;
            Debug.Log($"[WhaleSceneBuilder] Escena agregada a EditorBuildSettings como escena 0: {scenePath}");
        }

        [MenuItem("Neuroaventura/Build Android APK")]
        public static void BuildAndroid()
        {
            BuildScene();
            string outDir = "Builds";
            if (!Directory.Exists(outDir)) Directory.CreateDirectory(outDir);
            string apkPath = Path.Combine(outDir, "Neuroaventura_WhaleLookout.apk");

            BuildPlayerOptions buildPlayerOptions = new BuildPlayerOptions();
            buildPlayerOptions.scenes = new[] { ScenePath };
            buildPlayerOptions.locationPathName = apkPath;
            buildPlayerOptions.target = BuildTarget.Android;
            buildPlayerOptions.options = BuildOptions.None;

            var report = BuildPipeline.BuildPlayer(buildPlayerOptions);
            if (report.summary.result == UnityEditor.Build.Reporting.BuildResult.Succeeded)
            {
                Debug.Log($"[WhaleSceneBuilder] ¡Build APK completado con éxito! ({report.summary.totalSize} bytes) en {apkPath}");
            }
            else
            {
                Debug.LogError($"[WhaleSceneBuilder] Build APK falló con resultado: {report.summary.result}");
            }
        }

        [MenuItem("Neuroaventura/Build Windows Standalone")]
        public static void BuildWindows()
        {
            BuildScene();
            string outDir = "Builds/Windows";
            if (!Directory.Exists(outDir)) Directory.CreateDirectory(outDir);
            string exePath = Path.Combine(outDir, "Neuroaventura_WhaleLookout.exe");

            BuildPlayerOptions buildPlayerOptions = new BuildPlayerOptions();
            buildPlayerOptions.scenes = new[] { ScenePath };
            buildPlayerOptions.locationPathName = exePath;
            buildPlayerOptions.target = BuildTarget.StandaloneWindows64;
            buildPlayerOptions.options = BuildOptions.None;

            var report = BuildPipeline.BuildPlayer(buildPlayerOptions);
            if (report.summary.result == UnityEditor.Build.Reporting.BuildResult.Succeeded)
            {
                Debug.Log($"[WhaleSceneBuilder] ¡Build Windows completado con éxito! en {exePath}");
            }
            else
            {
                Debug.LogError($"[WhaleSceneBuilder] Build Windows falló con resultado: {report.summary.result}");
            }
        }
    }
}
#endif
