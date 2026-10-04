using System;
using UnityEngine;

namespace Neuroaventura.WhaleLookout
{
    [Serializable]
    public class LevelConfig
    {
        public int levelNumber = 1;
        public int totalTrials = 12;
        public float stimulusDuration = 2.0f; // Segundos que permanece visible
        public float minInterStimulusInterval = 1.2f;
        public float maxInterStimulusInterval = 2.2f;

        [Range(0f, 1f)] public float targetRatio = 0.65f;
        [Range(0f, 1f)] public float noGoRatio = 0.20f;
        [Range(0f, 1f)] public float distractorRatio = 0.15f;

        public static LevelConfig GetDefault(int level)
        {
            switch (level)
            {
                case 1:
                    return new LevelConfig
                    {
                        levelNumber = 1,
                        totalTrials = 10,
                        stimulusDuration = 2.2f,
                        minInterStimulusInterval = 1.5f,
                        maxInterStimulusInterval = 2.5f,
                        targetRatio = 0.70f,
                        noGoRatio = 0.15f,
                        distractorRatio = 0.15f
                    };
                case 2:
                    return new LevelConfig
                    {
                        levelNumber = 2,
                        totalTrials = 12,
                        stimulusDuration = 1.9f,
                        minInterStimulusInterval = 1.2f,
                        maxInterStimulusInterval = 2.0f,
                        targetRatio = 0.65f,
                        noGoRatio = 0.20f,
                        distractorRatio = 0.15f
                    };
                case 3:
                    return new LevelConfig
                    {
                        levelNumber = 3,
                        totalTrials = 15,
                        stimulusDuration = 1.6f,
                        minInterStimulusInterval = 1.0f,
                        maxInterStimulusInterval = 1.8f,
                        targetRatio = 0.60f,
                        noGoRatio = 0.25f,
                        distractorRatio = 0.15f
                    };
                case 4:
                    return new LevelConfig
                    {
                        levelNumber = 4,
                        totalTrials = 18,
                        stimulusDuration = 1.3f,
                        minInterStimulusInterval = 0.9f,
                        maxInterStimulusInterval = 1.5f,
                        targetRatio = 0.55f,
                        noGoRatio = 0.30f,
                        distractorRatio = 0.15f
                    };
                case 5:
                default:
                    return new LevelConfig
                    {
                        levelNumber = 5,
                        totalTrials = 20,
                        stimulusDuration = 1.1f,
                        minInterStimulusInterval = 0.8f,
                        maxInterStimulusInterval = 1.3f,
                        targetRatio = 0.50f,
                        noGoRatio = 0.30f,
                        distractorRatio = 0.20f
                    };
            }
        }
    }
}
