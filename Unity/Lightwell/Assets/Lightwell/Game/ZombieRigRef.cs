// The swap point for zombie art. One prefab per type (Zombie_Climber, Zombie_Sprinter, Zombie_Brute) carries this
// component; ZombieViews instantiates the prefab and drives the pivots named here.
// - Procedural prefabs (procedural = true) hold only the pivot skeleton. ZombieViews places the pivots from the
//   tunables and dresses them with generated parts in varied palette colours at spawn.
// - A rigged model (for example a Meshy export) sets procedural = false and points the fields at its own bones and
//   renderers. With driveLimbs = false only the root is posed (position, facing, fall tumble) and the model's own
//   Animator plays the climb/grab/fall clips, selected through the animator parameters below.
using UnityEngine;

namespace Lightwell.Game
{
    [DisallowMultipleComponent]
    public sealed class ZombieRigRef : MonoBehaviour
    {
        [Tooltip("Generated body: pivots are placed from the tunables and dressed with primitive parts at spawn.")]
        public bool procedural = true;
        [Tooltip("Pose the limb pivots procedurally (climb reach, grab strain, fall fling). Turn off for animated models.")]
        public bool driveLimbs = true;
        public Transform body, neck, head, armL, armR, legL, legR;
        [Tooltip("Optional: an animated model's Animator. Receives the int 'State' (0 climb, 1 grab, 2 fall) and the trigger 'Hit'.")]
        public Animator animator;
        [Tooltip("Rest spread of the arms, degrees (the V silhouette seen from above).")]
        public float armBaseOut = 17f;
    }
}
