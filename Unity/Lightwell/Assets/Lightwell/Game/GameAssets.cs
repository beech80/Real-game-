// Asset references the editor builder (Assets/Lightwell/Editor/LightwellBuilder.cs) wires into the scene.
// Materials here are templates: the runtime clones and tints them from the palette, so every shader the build
// needs is referenced by the scene and survives stripping.
using UnityEngine;
using UnityEngine.InputSystem;

namespace Lightwell.Game
{
    public class GameAssets : MonoBehaviour
    {
        [Header("Data")]
        public TextAsset tunables;
        public TextAsset tunablesAlt;
        public InputActionAsset actions;

        [Header("Material templates")]
        public Material litOpaque;        // URP Lit, emission keyword on
        public Material unlitOpaque;      // URP Unlit
        public Material additive;         // URP Particles/Unlit, additive
        public Material alphaBlend;       // URP Particles/Unlit, alpha blended
        public Material wall;             // URP Lit with generated brick albedo + normal map

        [Header("Zombie prefabs (optional; generated bodies are used when empty)")]
        public GameObject climberPrefab;
        public GameObject sprinterPrefab;
        public GameObject brutePrefab;

        [Header("Generated textures")]
        public Texture2D windowAtlas;     // 2x2: lit room, curtained room, dark glass, TV room
        public Texture2D radial;          // soft radial falloff
        public Texture2D softDot;         // particle dot
        public Texture2D star;            // muzzle star
        public Texture2D ring;            // UI ring
        public Texture2D edge;            // UI danger edge gradient
        public Texture2D grime;           // tiling noise for trims
    }
}
