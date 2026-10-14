using System.Linq;
using NUnit.Framework;
using UnityEditor;

namespace Neuroaventura.Tests
{
    public sealed class NeuroaventuraProductionTests
    {
        private const string ExpectedPackage = "com.neuroaventura.miradorballenas";
        private const string ExpectedScene =
            "Assets/NeuroaventuraAssets/Scenes/WhaleLookoutScene.unity";

        [Test]
        public void AndroidIdentityMatchesOperationalTarget()
        {
            Assert.That(
                PlayerSettings.GetApplicationIdentifier(BuildTargetGroup.Android),
                Is.EqualTo(ExpectedPackage));
            Assert.That(
                PlayerSettings.Android.targetArchitectures & AndroidArchitecture.ARM64,
                Is.EqualTo(AndroidArchitecture.ARM64));
        }

        [Test]
        public void WhaleLookoutSceneIsEnabledForBuild()
        {
            Assert.That(
                EditorBuildSettings.scenes.Any(
                    scene => scene.enabled && scene.path == ExpectedScene),
                Is.True,
                $"Expected enabled scene: {ExpectedScene}");
        }
    }
}
