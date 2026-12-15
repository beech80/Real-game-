// Procedural meshes generated in code: every shape in LIGHTWELL is built here, nothing is imported.
using System.Collections.Generic;
using UnityEngine;

namespace Lightwell.Game
{
    public static class MeshGen
    {
        public static Mesh Box(Vector3 size, string name = "box") { var b = new Builder(); b.Box(Vector3.zero, size, Quaternion.identity); return b.ToMesh(name); }

        public static Mesh Sphere(float r, int seg = 14, int rings = 10, string name = "sphere")
        {
            var b = new Builder(); b.Ellipsoid(Vector3.zero, new Vector3(r, r, r), seg, rings); return b.ToMesh(name);
        }

        /// <summary>Capsule along local Y, centred, total height h, radius r; taper scales the top ring radius.</summary>
        public static Mesh Capsule(float r, float h, int seg = 12, float taper = 1f, string name = "capsule")
        {
            var b = new Builder(); b.Capsule(Vector3.zero, r, h, seg, taper); return b.ToMesh(name);
        }

        public sealed class Builder
        {
            public readonly List<Vector3> V = new List<Vector3>();
            public readonly List<Vector3> N = new List<Vector3>();
            public readonly List<Vector2> UV = new List<Vector2>();
            public readonly List<Color> C = new List<Color>();
            public readonly List<int> T = new List<int>();
            public Color Tint = Color.white;

            public void Quad(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 n, Vector2 uv0, Vector2 uv1)
            {
                int i = V.Count;
                V.Add(a); V.Add(b); V.Add(c); V.Add(d);
                for (int k = 0; k < 4; k++) { N.Add(n); C.Add(Tint); }
                UV.Add(new Vector2(uv0.x, uv0.y)); UV.Add(new Vector2(uv1.x, uv0.y)); UV.Add(new Vector2(uv1.x, uv1.y)); UV.Add(new Vector2(uv0.x, uv1.y));
                // front face follows the requested normal whatever order the corners came in
                if (Vector3.Dot(Vector3.Cross(c - a, b - a), n) >= 0) { T.Add(i); T.Add(i + 2); T.Add(i + 1); T.Add(i); T.Add(i + 3); T.Add(i + 2); }
                else { T.Add(i); T.Add(i + 1); T.Add(i + 2); T.Add(i); T.Add(i + 2); T.Add(i + 3); }
            }

            public void Box(Vector3 c, Vector3 size, Quaternion rot, float uvScale = 0)
            {
                Vector3 h = size * 0.5f;
                Vector3[] dirs = { Vector3.right, Vector3.left, Vector3.up, Vector3.down, Vector3.forward, Vector3.back };
                foreach (var n in dirs)
                {
                    Vector3 u = Mathf.Abs(n.y) > 0.5f ? Vector3.right : Vector3.up;
                    Vector3 vv = Vector3.Cross(n, u);
                    Vector3 hn = Vector3.Scale(n, h), hu = Vector3.Scale(u, h), hv = Vector3.Scale(vv, h);
                    float su = uvScale > 0 ? (2 * hu.magnitude) / uvScale : 1, sv = uvScale > 0 ? (2 * hv.magnitude) / uvScale : 1;
                    Quad(c + rot * (hn - hu - hv), c + rot * (hn - hu + hv), c + rot * (hn + hu + hv), c + rot * (hn + hu - hv), rot * n, Vector2.zero, new Vector2(sv, su));
                }
            }

            public void Ellipsoid(Vector3 c, Vector3 r, int seg, int rings)
            {
                int start = V.Count;
                for (int y = 0; y <= rings; y++)
                {
                    float v = (float)y / rings, phi = v * Mathf.PI;
                    for (int x = 0; x <= seg; x++)
                    {
                        float u = (float)x / seg, th = u * Mathf.PI * 2;
                        var n = new Vector3(Mathf.Sin(phi) * Mathf.Cos(th), Mathf.Cos(phi), Mathf.Sin(phi) * Mathf.Sin(th));
                        V.Add(c + Vector3.Scale(n, r)); N.Add(new Vector3(n.x / r.x, n.y / r.y, n.z / r.z).normalized); UV.Add(new Vector2(u, 1 - v)); C.Add(Tint);
                    }
                }
                for (int y = 0; y < rings; y++)
                    for (int x = 0; x < seg; x++)
                    {
                        int a = start + y * (seg + 1) + x, b = a + seg + 1;
                        T.Add(a); T.Add(a + 1); T.Add(b); T.Add(a + 1); T.Add(b + 1); T.Add(b);
                    }
            }

            public void Capsule(Vector3 c, float r, float h, int seg, float taper)
            {
                int start = V.Count; int hemi = Mathf.Max(2, seg / 3);
                float half = Mathf.Max(0, h / 2 - r);
                var rows = new List<(float y, float rad, float ny)>();
                for (int i = 0; i <= hemi; i++) { float a = Mathf.PI / 2 * (1 - (float)i / hemi); rows.Add((-half - r * Mathf.Sin(a), r * Mathf.Cos(a), -Mathf.Sin(a))); }
                for (int i = 0; i <= hemi; i++) { float a = Mathf.PI / 2 * ((float)i / hemi); rows.Add((half + r * taper * Mathf.Sin(a), r * taper * Mathf.Cos(a), Mathf.Sin(a))); }
                for (int y = 0; y < rows.Count; y++)
                    for (int x = 0; x <= seg; x++)
                    {
                        float th = (float)x / seg * Mathf.PI * 2; var row = rows[y];
                        float nr = Mathf.Sqrt(Mathf.Max(0, 1 - row.ny * row.ny));
                        V.Add(c + new Vector3(Mathf.Cos(th) * row.rad, row.y, Mathf.Sin(th) * row.rad));
                        N.Add(new Vector3(Mathf.Cos(th) * nr, row.ny, Mathf.Sin(th) * nr).normalized); UV.Add(new Vector2((float)x / seg, (float)y / (rows.Count - 1))); C.Add(Tint);
                    }
                for (int y = 0; y < rows.Count - 1; y++)
                    for (int x = 0; x < seg; x++)
                    {
                        int a = start + y * (seg + 1) + x, b = a + seg + 1;
                        T.Add(a); T.Add(b); T.Add(a + 1); T.Add(a + 1); T.Add(b); T.Add(b + 1);
                    }
            }

            /// <summary>Open cylinder along Y.</summary>
            public void Cylinder(Vector3 c, float r, float h, int seg)
            {
                int start = V.Count;
                for (int y = 0; y <= 1; y++)
                    for (int x = 0; x <= seg; x++)
                    {
                        float th = (float)x / seg * Mathf.PI * 2; var n = new Vector3(Mathf.Cos(th), 0, Mathf.Sin(th));
                        V.Add(c + n * r + Vector3.up * (y - 0.5f) * h); N.Add(n); UV.Add(new Vector2((float)x / seg, y * h)); C.Add(Tint);
                    }
                for (int x = 0; x < seg; x++) { int a = start + x, b = a + seg + 1; T.Add(a); T.Add(b); T.Add(a + 1); T.Add(a + 1); T.Add(b); T.Add(b + 1); }
            }

            public Mesh ToMesh(string name)
            {
                var m = new Mesh { name = name };
                if (V.Count > 65000) m.indexFormat = UnityEngine.Rendering.IndexFormat.UInt32;
                m.SetVertices(V); m.SetNormals(N); m.SetUVs(0, UV); m.SetColors(C); m.SetTriangles(T, 0);
                m.RecalculateBounds(); m.RecalculateTangents();
                return m;
            }
        }
    }
}
