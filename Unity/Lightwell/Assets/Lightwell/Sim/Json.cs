// Minimal JSON reader for the tunables file. Engine-free (no UnityEngine), so the sim assembly stays pure.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;

namespace Lightwell.Sim
{
    public sealed class JsonNode
    {
        public enum Kind { Null, Bool, Number, String, Array, Object }
        public Kind Type;
        public double Num;
        public bool Bool;
        public string Str;
        public List<JsonNode> Arr;
        public Dictionary<string, JsonNode> Obj;
        public List<string> Keys; // object key order, for stable deep-equality output

        public JsonNode this[string key]
        {
            get
            {
                if (Type != Kind.Object || !Obj.TryGetValue(key, out var v)) throw new KeyNotFoundException("tunables: missing key '" + key + "'");
                return v;
            }
        }
        public JsonNode this[int i] => Arr[i];
        public bool Has(string key) => Type == Kind.Object && Obj.ContainsKey(key);
        public int Count => Type == Kind.Array ? Arr.Count : Type == Kind.Object ? Obj.Count : 0;
        public double D => Type == Kind.Number ? Num : throw new FormatException("tunables: not a number");
        public float F => (float)D;
        public int I => (int)Math.Round(D);
        public string S => Type == Kind.String ? Str : throw new FormatException("tunables: not a string");
        public double[] Doubles() { var a = new double[Arr.Count]; for (int i = 0; i < a.Length; i++) a[i] = Arr[i].D; return a; }
        public string[] Strings() { var a = new string[Arr.Count]; for (int i = 0; i < a.Length; i++) a[i] = Arr[i].S; return a; }
        public double Get(string key, double fallback) => Has(key) && Obj[key].Type == Kind.Number ? Obj[key].Num : fallback;

        /// <summary>Canonical text form (sorted keys, round-trip numbers) used to prove live tunables deep-equal the file.</summary>
        public string Canonical()
        {
            var sb = new StringBuilder(); Write(sb); return sb.ToString();
        }
        void Write(StringBuilder sb)
        {
            switch (Type)
            {
                case Kind.Null: sb.Append("null"); break;
                case Kind.Bool: sb.Append(Bool ? "true" : "false"); break;
                case Kind.Number: sb.Append(Num.ToString("R", CultureInfo.InvariantCulture)); break;
                case Kind.String: sb.Append('"').Append(Str.Replace("\\", "\\\\").Replace("\"", "\\\"")).Append('"'); break;
                case Kind.Array:
                    sb.Append('[');
                    for (int i = 0; i < Arr.Count; i++) { if (i > 0) sb.Append(','); Arr[i].Write(sb); }
                    sb.Append(']'); break;
                default:
                    var keys = new List<string>(Obj.Keys); keys.Sort(StringComparer.Ordinal);
                    sb.Append('{');
                    for (int i = 0; i < keys.Count; i++) { if (i > 0) sb.Append(','); sb.Append('"').Append(keys[i]).Append("\":"); Obj[keys[i]].Write(sb); }
                    sb.Append('}'); break;
            }
        }
    }

    public static class Json
    {
        public static JsonNode Parse(string text)
        {
            int i = 0;
            var n = Value(text, ref i);
            Ws(text, ref i);
            if (i != text.Length) throw new FormatException("json: trailing data at " + i);
            return n;
        }

        static void Ws(string s, ref int i) { while (i < s.Length && char.IsWhiteSpace(s[i])) i++; }

        static JsonNode Value(string s, ref int i)
        {
            Ws(s, ref i);
            if (i >= s.Length) throw new FormatException("json: unexpected end");
            char c = s[i];
            if (c == '{')
            {
                i++; var n = new JsonNode { Type = JsonNode.Kind.Object, Obj = new Dictionary<string, JsonNode>(), Keys = new List<string>() };
                Ws(s, ref i);
                if (s[i] == '}') { i++; return n; }
                for (;;)
                {
                    Ws(s, ref i); var k = Str(s, ref i); Ws(s, ref i);
                    if (s[i] != ':') throw new FormatException("json: ':' expected at " + i);
                    i++; n.Obj[k] = Value(s, ref i); n.Keys.Add(k); Ws(s, ref i);
                    if (s[i] == ',') { i++; continue; }
                    if (s[i] == '}') { i++; return n; }
                    throw new FormatException("json: ',' or '}' expected at " + i);
                }
            }
            if (c == '[')
            {
                i++; var n = new JsonNode { Type = JsonNode.Kind.Array, Arr = new List<JsonNode>() };
                Ws(s, ref i);
                if (s[i] == ']') { i++; return n; }
                for (;;)
                {
                    n.Arr.Add(Value(s, ref i)); Ws(s, ref i);
                    if (s[i] == ',') { i++; continue; }
                    if (s[i] == ']') { i++; return n; }
                    throw new FormatException("json: ',' or ']' expected at " + i);
                }
            }
            if (c == '"') return new JsonNode { Type = JsonNode.Kind.String, Str = Str(s, ref i) };
            if (s.Length - i >= 4 && string.CompareOrdinal(s, i, "true", 0, 4) == 0) { i += 4; return new JsonNode { Type = JsonNode.Kind.Bool, Bool = true }; }
            if (s.Length - i >= 5 && string.CompareOrdinal(s, i, "false", 0, 5) == 0) { i += 5; return new JsonNode { Type = JsonNode.Kind.Bool, Bool = false }; }
            if (s.Length - i >= 4 && string.CompareOrdinal(s, i, "null", 0, 4) == 0) { i += 4; return new JsonNode { Type = JsonNode.Kind.Null }; }
            int st = i;
            while (i < s.Length && "+-0123456789.eE".IndexOf(s[i]) >= 0) i++;
            if (st == i) throw new FormatException("json: unexpected '" + c + "' at " + i);
            return new JsonNode { Type = JsonNode.Kind.Number, Num = double.Parse(s.Substring(st, i - st), NumberStyles.Float, CultureInfo.InvariantCulture) };
        }

        static string Str(string s, ref int i)
        {
            if (s[i] != '"') throw new FormatException("json: string expected at " + i);
            i++; var sb = new StringBuilder();
            while (s[i] != '"')
            {
                char c = s[i++];
                if (c != '\\') { sb.Append(c); continue; }
                char e = s[i++];
                switch (e)
                {
                    case 'n': sb.Append('\n'); break;
                    case 't': sb.Append('\t'); break;
                    case 'r': sb.Append('\r'); break;
                    case 'b': sb.Append('\b'); break;
                    case 'f': sb.Append('\f'); break;
                    case 'u': sb.Append((char)Convert.ToInt32(s.Substring(i, 4), 16)); i += 4; break;
                    default: sb.Append(e); break;
                }
            }
            i++;
            return sb.ToString();
        }
    }
}
