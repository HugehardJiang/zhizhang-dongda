package cn.neu.zhizhangdongda;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.util.JsonReader;

import org.json.JSONObject;

import java.io.StringReader;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

/** Per-account, per-term snapshots. SQLite commits metadata and meetings together. */
final class PersonalCacheStore extends SQLiteOpenHelper {
    private static final String SCHEMA = "zhizhang-personal-cache/v3";
    private static final int SINGLE_QUERY_CHAR_LIMIT = 400_000;
    private static final int READ_CHUNK_CHARS = 262_144;
    private static final char[] HEX_DIGITS = "0123456789abcdef".toCharArray();
    private static final ThreadLocal<MessageDigest> SHA256 = new ThreadLocal<>();

    static final class LoadedCache {
        final String payload;
        final String studentId;

        LoadedCache(String payload, String studentId) {
            this.payload = payload;
            this.studentId = studentId;
        }
    }

    private String cachedProfile = "";
    private LoadedCache cachedResult;

    PersonalCacheStore(Context context) {
        super(context, "personal-cache-v3.db", null, 1);
    }

    @Override public void onConfigure(SQLiteDatabase db) {
        // WAL mode preserves transaction atomicity while eliminating full-file
        // rollback journal copies on commit.
        db.enableWriteAheadLogging();
        db.execSQL("PRAGMA synchronous=NORMAL");
        db.execSQL("PRAGMA temp_store=MEMORY");
    }

    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE snapshots (profile TEXT NOT NULL, part TEXT NOT NULL, body TEXT NOT NULL, digest TEXT NOT NULL, previous TEXT, previous_digest TEXT, PRIMARY KEY(profile,part))");
        db.execSQL("CREATE TABLE active_profile (id INTEGER PRIMARY KEY CHECK(id=1), profile TEXT NOT NULL)");
    }

    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        throw new IllegalStateException("Unsupported cache database version");
    }

    synchronized void save(String profile, JSONObject payload) throws Exception {
        String studentId = payload.optString("studentId").trim();
        if (!SCHEMA.equals(payload.optString("schema")) || studentId.isEmpty()) {
            throw new IllegalArgumentException("Invalid cache identity");
        }
        JSONObject terms = payload.getJSONObject("termSnapshots");
        if (!terms.has(payload.getString("termCode"))) throw new IllegalArgumentException("Missing current term");

        // Build metadata without cloning/serializing the full termSnapshots tree.
        // Put studentId first so streaming readers can extract it immediately.
        JSONObject metadata = new JSONObject();
        metadata.put("studentId", payload.getString("studentId"));
        Iterator<String> metaKeys = payload.keys();
        while (metaKeys.hasNext()) {
            String key = metaKeys.next();
            if (!"termSnapshots".equals(key) && !"recoveredPrevious".equals(key) && !"studentId".equals(key)) {
                metadata.put(key, payload.get(key));
            }
        }

        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            put(db, profile, "meta", metadata.toString());
            Iterator<String> keys = terms.keys();
            while (keys.hasNext()) {
                String term = keys.next();
                JSONObject snapshot = terms.getJSONObject(term);
                validateTerm(snapshot);
                put(db, profile, "term:" + term, snapshot.toString());
            }
            ContentValues active = new ContentValues();
            active.put("id", 1);
            active.put("profile", profile);
            if (db.insertWithOnConflict("active_profile", null, active, SQLiteDatabase.CONFLICT_REPLACE) < 0) {
                throw new IllegalStateException("Cache profile update failed");
            }
            db.setTransactionSuccessful();
            if (profile.equals(cachedProfile)) {
                cachedProfile = "";
                cachedResult = null;
            }
        } finally {
            db.endTransaction();
        }
    }

    private static void validateTerm(JSONObject value) throws Exception {
        value.getJSONArray("courses");
        value.getJSONArray("scheduleDetail");
    }

    private static String digest(String text) throws Exception {
        MessageDigest md = SHA256.get();
        if (md == null) {
            md = MessageDigest.getInstance("SHA-256");
            SHA256.set(md);
        } else {
            md.reset();
        }
        byte[] bytes = md.digest(text.getBytes(StandardCharsets.UTF_8));
        char[] chars = new char[bytes.length * 2];
        for (int i = 0; i < bytes.length; i++) {
            int v = bytes[i] & 0xff;
            chars[i * 2] = HEX_DIGITS[v >>> 4];
            chars[i * 2 + 1] = HEX_DIGITS[v & 0x0f];
        }
        return new String(chars);
    }

    // CursorWindow cannot hold multi-megabyte rows. Read small rows in one query
    // and fall back to bounded 256K-char substr chunks only when needed.
    private static String readColumn(SQLiteDatabase db, String profile, String part, String column, int expectedChars) {
        if (expectedChars >= 0 && expectedChars <= SINGLE_QUERY_CHAR_LIMIT) {
            try (Cursor row = db.rawQuery(
                    "SELECT " + column + " FROM snapshots WHERE profile=? AND part=?",
                    new String[]{profile, part})) {
                if (!row.moveToFirst() || row.isNull(0)) return null;
                return row.getString(0);
            }
        }
        StringBuilder result = new StringBuilder(expectedChars > 0 ? Math.min(expectedChars, 4 * 1024 * 1024) : 1024);
        for (int offset = 1; ; offset += READ_CHUNK_CHARS) {
            try (Cursor row = db.rawQuery(
                    "SELECT substr(" + column + ",?,?) FROM snapshots WHERE profile=? AND part=?",
                    new String[]{String.valueOf(offset), String.valueOf(READ_CHUNK_CHARS), profile, part})) {
                if (!row.moveToFirst() || row.isNull(0)) return offset == 1 ? null : result.toString();
                String chunk = row.getString(0);
                if (chunk.isEmpty()) return result.toString();
                result.append(chunk);
                if (chunk.length() < READ_CHUNK_CHARS) return result.toString();
            }
        }
    }

    private static String validBody(SQLiteDatabase db, String profile, String part,
                                    boolean previous, int charLen, String storedChecksum,
                                    boolean parseCheck) throws Exception {
        String body = readColumn(db, profile, part, previous ? "previous" : "body", charLen);
        if (body == null) throw new IllegalStateException("Missing cache part");
        String checksum = storedChecksum;
        if (checksum == null) {
            checksum = readColumn(db, profile, part, previous ? "previous_digest" : "digest", 64);
        }
        if (!digest(body).equals(checksum)) throw new IllegalStateException("Cache checksum mismatch");
        if (parseCheck) {
            JSONObject value = new JSONObject(body);
            if (part.startsWith("term:")) validateTerm(value);
        } else {
            String trimmed = body.trim();
            if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) {
                throw new IllegalStateException("Malformed cache object");
            }
        }
        return body;
    }

    private static void put(SQLiteDatabase db, String profile, String part, String body) throws Exception {
        String newDigest = digest(body);
        int bodyLen = -1;
        String bodyDigest = null;
        int prevLen = -1;
        String prevDigest = null;
        boolean rowExists = false;

        try (Cursor meta = db.rawQuery(
                "SELECT length(body), digest, length(previous), previous_digest FROM snapshots WHERE profile=? AND part=?",
                new String[]{profile, part})) {
            if (meta.moveToFirst()) {
                rowExists = true;
                bodyLen = meta.isNull(0) ? -1 : meta.getInt(0);
                bodyDigest = meta.isNull(1) ? null : meta.getString(1);
                prevLen = meta.isNull(2) ? -1 : meta.getInt(2);
                prevDigest = meta.isNull(3) ? null : meta.getString(3);
            }
        }

        // Fast unchanged short-circuit: if digest matches, verify raw equality without parsing JSON.
        if (rowExists && newDigest.equals(bodyDigest)) {
            String existing = readColumn(db, profile, part, "body", bodyLen);
            if (body.equals(existing)) return;
        }

        String previous = null;
        String previousDigest = null;
        if (rowExists) {
            try {
                previous = validBody(db, profile, part, false, bodyLen, bodyDigest, false);
                previousDigest = bodyDigest;
            } catch (Exception ignored) {
                try {
                    previous = validBody(db, profile, part, true, prevLen, prevDigest, true);
                    previousDigest = prevDigest;
                } catch (Exception noPrevious) { /* first commit or unrecoverable prior */ }
            }
            if (body.equals(previous)) return;
        }

        ContentValues values = new ContentValues();
        values.put("profile", profile);
        values.put("part", part);
        values.put("body", body);
        values.put("digest", newDigest);
        values.put("previous", previous);
        values.put("previous_digest", previousDigest);
        if (db.insertWithOnConflict("snapshots", null, values, SQLiteDatabase.CONFLICT_REPLACE) < 0) {
            throw new IllegalStateException("Cache transaction failed");
        }
    }

    synchronized String lastProfile() {
        try (Cursor row = getReadableDatabase().rawQuery("SELECT profile FROM active_profile WHERE id=1", null)) {
            return row.moveToFirst() ? row.getString(0) : "";
        }
    }

    synchronized String load(String profile) throws Exception {
        return loadWithStudentId(profile).payload;
    }

    synchronized LoadedCache loadWithStudentId(String profile) throws Exception {
        if (profile != null && !profile.isEmpty() && profile.equals(cachedProfile) && cachedResult != null) {
            return cachedResult;
        }
        String metaBody = null;
        List<String> termKeys = new ArrayList<>();
        List<String> termBodies = new ArrayList<>();
        int totalTermChars = 0;
        boolean recovered = false;

        SQLiteDatabase db = getReadableDatabase();
        try (Cursor rows = db.rawQuery(
                "SELECT part, length(body), digest, length(previous), previous_digest FROM snapshots WHERE profile=?",
                new String[]{profile})) {
            while (rows.moveToNext()) {
                String part = rows.getString(0);
                int bodyLen = rows.isNull(1) ? -1 : rows.getInt(1);
                String bodyDigest = rows.isNull(2) ? null : rows.getString(2);
                int prevLen = rows.isNull(3) ? -1 : rows.getInt(3);
                String prevDigest = rows.isNull(4) ? null : rows.getString(4);

                String raw;
                try {
                    raw = validBody(db, profile, part, false, bodyLen, bodyDigest, false);
                } catch (Exception corrupt) {
                    raw = validBody(db, profile, part, true, prevLen, prevDigest, true);
                    recovered = true;
                }
                if ("meta".equals(part)) {
                    metaBody = raw;
                } else if (part.startsWith("term:")) {
                    String trimmed = raw.trim();
                    termKeys.add(part.substring(5));
                    termBodies.add(trimmed);
                    totalTermChars += trimmed.length() + 32;
                }
            }
        }
        if (metaBody == null) return new LoadedCache("", "");

        String trimmedMeta = metaBody.trim();
        String studentId = extractStudentId(trimmedMeta);
        String assembled;

        if (trimmedMeta.startsWith("{") && trimmedMeta.endsWith("}")
                && !trimmedMeta.contains("\"termSnapshots\"")
                && !trimmedMeta.contains("\"recoveredPrevious\"")) {
            StringBuilder out = new StringBuilder(trimmedMeta.length() + totalTermChars + 64);
            if (trimmedMeta.length() <= 2) {
                out.append('{');
            } else {
                out.append(trimmedMeta, 0, trimmedMeta.length() - 1).append(',');
            }
            out.append("\"termSnapshots\":{");
            for (int i = 0; i < termKeys.size(); i++) {
                if (i > 0) out.append(',');
                out.append(JSONObject.quote(termKeys.get(i))).append(':').append(termBodies.get(i));
            }
            out.append("},\"recoveredPrevious\":").append(recovered).append('}');
            assembled = out.toString();
        } else {
            JSONObject metadata = new JSONObject(trimmedMeta);
            JSONObject terms = new JSONObject();
            for (int i = 0; i < termKeys.size(); i++) {
                terms.put(termKeys.get(i), new JSONObject(termBodies.get(i)));
            }
            metadata.put("termSnapshots", terms);
            metadata.put("recoveredPrevious", recovered);
            assembled = metadata.toString();
            if (studentId.isEmpty()) studentId = metadata.optString("studentId", "");
        }

        LoadedCache loaded = new LoadedCache(assembled, studentId);
        if (profile != null && !profile.isEmpty()) {
            cachedProfile = profile;
            cachedResult = loaded;
        }
        return loaded;
    }

    private static String extractStudentId(String json) {
        try (JsonReader reader = new JsonReader(new StringReader(json))) {
            reader.beginObject();
            while (reader.hasNext()) {
                String name = reader.nextName();
                if ("studentId".equals(name)) {
                    return reader.nextString();
                }
                reader.skipValue();
            }
        } catch (Exception ignored) {
            try {
                return new JSONObject(json).optString("studentId", "");
            } catch (Exception nested) {
                return "";
            }
        }
        return "";
    }

    synchronized void clear(String profile) {
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            db.delete("snapshots", "profile=?", new String[]{profile});
            db.delete("active_profile", "profile=?", new String[]{profile});
            db.setTransactionSuccessful();
            if (profile != null && profile.equals(cachedProfile)) {
                cachedProfile = "";
                cachedResult = null;
            }
        } finally {
            db.endTransaction();
        }
    }
}
