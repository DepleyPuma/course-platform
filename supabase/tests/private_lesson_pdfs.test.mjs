// Integration tests for private course content. They need a THROWAWAY local
// Supabase stack and the built app; see docs/private-lesson-pdfs.md.
// The baseline requires a fresh stack; only 127.0.0.1 is accepted.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { before, test } from "node:test";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
// The encoder Next.js itself uses for server action arguments.
import reactClient from "next/dist/compiled/react-server-dom-turbopack/client.node.js";

const API = process.env.NEXT_PUBLIC_SUPABASE_URL;
const PUBLISHABLE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SECRET = process.env.SUPABASE_SECRET_KEY;
const APP = process.env.NEXT_PUBLIC_SITE_URL;
const DB_CONTAINER = process.env.TEST_DB_CONTAINER;
for (const url of [API, APP]) {
  assert.equal(new URL(url).hostname, "127.0.0.1", "local stack only");
}

const { encodeReply } = reactClient;
const BUCKET = "lessons_materials";
const LEGACY = `https://spzefehvsmcwydmqofkc.supabase.co/storage/v1/object/public/${BUCKET}/`;
const PDF = Buffer.from("%PDF-1.4\n% synthetic\n%%EOF\n");
const ids = Object.fromEntries(
  [
    "pub",
    "draft",
    "empty",
    "pdf",
    "rootPdf",
    "draftPdf",
    "hiddenPdf",
    "text",
    "draftText",
  ].map((key) => [key, randomUUID()]),
);
const paths = {
  pdf: `${ids.pub}/${randomUUID()}-old.pdf`,
  rootPdf: `root-${randomUUID()}.pdf`,
  draftPdf: `${ids.pub}/${randomUUID()}-draft.pdf`,
  hiddenPdf: `${ids.draft}/${randomUUID()}-hidden.pdf`,
};

function sql(text, { transaction = false } = {}) {
  return execFileSync(
    "docker",
    [
      "exec",
      "-i",
      DB_CONTAINER,
      "psql",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-qAtX",
      "-v",
      "ON_ERROR_STOP=1",
      ...(transaction ? ["-1"] : []),
    ],
    { input: text, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] },
  ).trim();
}
const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const [restrictReads, addPath, makePrivate] = [
  "20261215190000_restrict_course_content_reads",
  "20261215190100_add_lesson_pdf_path",
  "20261215190200_make_lessons_materials_private",
].map((name) => read(`../migrations/${name}.sql`));

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const secret = createClient(API, SECRET, options);
const anon = createClient(API, PUBLISHABLE, options);
const people = {};

async function signIn(role) {
  const email = `${role}-${randomUUID()}@example.test`;
  const password = randomUUID();
  const { data, error } = await secret.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  assert.ifError(error);
  sql(`insert into public.users (id, email, firstname, lastname, role)
       values ('${data.user.id}', '${email}', 'Test', 'Testowy', '${role}')`);

  const jar = new Map();
  const client = createServerClient(API, PUBLISHABLE, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (items) =>
        items.forEach(({ name, value }) => jar.set(name, value)),
    },
  });
  assert.ifError(
    (await client.auth.signInWithPassword({ email, password })).error,
  );
  return {
    id: data.user.id,
    client,
    cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; "),
  };
}

const get = (path, person) =>
  fetch(`${APP}${path}`, {
    redirect: "manual",
    headers: person ? { cookie: person.cookie } : {},
  });
const coursePdf = (moduleId, lessonId, person) =>
  get(`/course/${moduleId}/${lessonId}/pdf`, person);
const adminPdf = (moduleId, lessonId, person) =>
  get(`/admin/modules/${moduleId}/lessons/${lessonId}/pdf`, person);
const publicUrl = (path) =>
  `${API}/storage/v1/object/public/${BUCKET}/${path}?nocache=${randomUUID()}`;
const objectExists = (path) =>
  sql(
    `select count(*) from storage.objects where bucket_id = '${BUCKET}' and name = '${path}'`,
  ) === "1";
const lesson = (id, column) =>
  sql(
    `select coalesce(${column}::text, '') from public.lessons where id = '${id}'`,
  );

// Calls the built server action the way the browser does.
const actions = Object.entries(
  JSON.parse(read("../../.next/server/server-reference-manifest.json")).node,
);
async function callAction(name, person, path, fields) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields))
    formData.append(key, value);
  const body = await encodeReply([{}, formData]);
  const [id] = actions.find(([, action]) => action.exportedName === name);
  const response = await fetch(`${APP}${path}`, {
    method: "POST",
    redirect: "manual",
    headers: {
      cookie: person.cookie,
      "Next-Action": id,
      Accept: "text/x-component",
    },
    body,
  });
  return {
    redirect: response.headers.get("x-action-redirect"),
    text: await response.text(),
  };
}
async function adminUpload(moduleId) {
  const uploadId = randomUUID();
  const path = `${moduleId}/${uploadId}.pdf`;
  const { error } = await people.admin.client.storage
    .from(BUCKET)
    .upload(path, PDF, { upsert: false, contentType: "application/pdf" });
  assert.ifError(error);
  return { uploadId, path };
}
const updatePdf = (id, fields, person = people.admin) =>
  callAction(
    "updateLessonAction",
    person,
    `/admin/modules/${ids.pub}/lessons/${id}/edit`,
    {
      moduleId: ids.pub,
      id,
      title: "PDF",
      type: "pdf",
      status: "published",
      ...fields,
    },
  );

before(async () => {
  sql(read("./private_lesson_pdfs.baseline.sql"), { transaction: true });
  for (const path of Object.values(paths)) {
    const { error } = await secret.storage
      .from(BUCKET)
      .upload(path, PDF, { contentType: "application/pdf" });
    assert.ifError(error);
  }
  sql(`
    insert into public.modules (id, title, order_index, status) values
      ('${ids.empty}', 'Empty', 1, 'published'),
      ('${ids.draft}', 'Draft', 2, 'draft'),
      ('${ids.pub}', 'Published', 3, 'published');
    insert into public.lessons (id, module_id, title, type, status, order_index, pdf_url, text_content) values
      ('${ids.pdf}', '${ids.pub}', 'PDF', 'pdf', 'published', 1, '${LEGACY}${paths.pdf}', null),
      ('${ids.rootPdf}', '${ids.pub}', 'Root PDF', 'pdf', 'published', 2, '${LEGACY}${paths.rootPdf}', null),
      ('${ids.text}', '${ids.pub}', 'Text', 'text', 'published', 3, null, 'VISIBLE-TEXT'),
      ('${ids.draftPdf}', '${ids.pub}', 'SECRET-DRAFT', 'pdf', 'draft', 4, '${LEGACY}${paths.draftPdf}', null),
      ('${ids.draftText}', '${ids.empty}', 'SECRET-DRAFT', 'text', 'draft', 1, null, 'SECRET-TEXT'),
      ('${ids.hiddenPdf}', '${ids.draft}', 'SECRET-HIDDEN', 'pdf', 'published', 1, '${LEGACY}${paths.hiddenPdf}', null);
  `);
  people.user = await signIn("user");
  people.admin = await signIn("admin");
});

test("baseline reproduces the problem", async () => {
  assert.equal((await fetch(publicUrl(paths.draftPdf))).status, 200);
  assert.ok((await anon.from("lessons").select("id")).data.length > 0);
});

test("migrations refuse unexpected state and change nothing", () => {
  const snapshot = () =>
    sql(`
    select md5(string_agg(to_jsonb(p)::text, '' order by tablename, policyname)) from pg_policies p;
    select md5(string_agg(to_jsonb(l)::text, '' order by id)) from public.lessons l;
    select public from storage.buckets where id = '${BUCKET}';`);
  const initial = snapshot();
  const refuses = (text, message) =>
    assert.throws(
      () => sql(text, { transaction: true }),
      (error) => message.test(error.stderr),
    );

  refuses(
    `create policy extra on public.lessons for select using (true);${restrictReads}`,
    /Unexpected policies/,
  );
  refuses(
    `alter table public.lessons disable row level security;${restrictReads}`,
    /RLS is disabled/,
  );
  refuses(
    `update public.lessons set pdf_url = 'https://elsewhere.test/a.pdf' where id = '${ids.pdf}';${addPath}`,
    /Unexpected lessons.pdf_url/,
  );
  refuses(
    `update public.lessons set pdf_url = pdf_url || 'x' where id = '${ids.pdf}';${addPath}`,
    /missing storage object/,
  );
  refuses(
    `create policy extra on storage.objects for select using (true);${addPath}${makePrivate}`,
    /Unexpected policies on storage/,
  );
  refuses(
    `${addPath} insert into public.lessons (module_id, title, type, order_index) values ('${ids.pub}', 'x', 'pdf', 9);${makePrivate}`,
    /no matching storage object/,
  );
  assert.equal(snapshot(), initial);
});

test("step 1 closes anonymous and draft reads, admin keeps full access", async () => {
  sql(restrictReads);
  for (const table of ["modules", "lessons"]) {
    assert.deepEqual((await anon.from(table).select("id")).data, [], table);
  }
  const visible = async (person, table) =>
    (await person.client.from(table).select("id")).data
      .map((row) => row.id)
      .sort();
  assert.deepEqual(
    await visible(people.user, "modules"),
    [ids.pub, ids.empty].sort(),
  );
  assert.deepEqual(
    await visible(people.user, "lessons"),
    [ids.pdf, ids.rootPdf, ids.text].sort(),
  );
  assert.equal((await visible(people.admin, "modules")).length, 3);
  assert.equal((await visible(people.admin, "lessons")).length, 6);

  const insert = {
    module_id: ids.pub,
    title: "x",
    type: "text",
    order_index: 9,
  };
  assert.equal(
    (await people.user.client.from("lessons").insert(insert)).error.code,
    "42501",
  );
  const created = await people.admin.client
    .from("lessons")
    .insert({ ...insert, status: "draft" })
    .select()
    .single();
  assert.ifError(created.error);
  assert.equal(
    (
      await people.admin.client
        .from("lessons")
        .update({ title: "y" })
        .eq("id", created.data.id)
        .select()
    ).data.length,
    1,
  );
  assert.equal(
    (
      await people.admin.client
        .from("lessons")
        .delete()
        .eq("id", created.data.id)
        .select()
    ).data.length,
    1,
  );
});

test("step 2 stores paths and keeps legacy data; signing already works", async () => {
  sql(addPath);
  sql("notify pgrst, 'reload schema'");
  for (const key of Object.keys(paths)) {
    assert.equal(lesson(ids[key], "pdf_path"), paths[key]);
    assert.equal(lesson(ids[key], "pdf_url"), LEGACY + paths[key]);
  }
  for (const bad of [
    `${LEGACY}a.pdf`,
    "a.pdf?token=x",
    "/a.pdf",
    "a//b.pdf",
    "",
  ]) {
    assert.throws(
      () =>
        sql(
          `update public.lessons set pdf_path = '${bad}' where id = '${ids.pdf}'`,
        ),
      /lessons_pdf_path_format/,
    );
  }
  await new Promise((resolve) => setTimeout(resolve, 1000));
  assert.equal((await coursePdf(ids.pub, ids.pdf, people.user)).status, 302);
});

test("step 3 picks up a late legacy write and closes the bucket", async () => {
  const late = `${ids.pub}/${randomUUID()}-late.pdf`;
  assert.ifError(
    (
      await secret.storage
        .from(BUCKET)
        .upload(late, PDF, { contentType: "application/pdf" })
    ).error,
  );
  sql(
    `update public.lessons set pdf_url = '${LEGACY}${late}' where id = '${ids.rootPdf}'`,
  );
  const objects = sql("select count(*) from storage.objects");
  sql(makePrivate);
  assert.equal(lesson(ids.rootPdf, "pdf_path"), late);
  assert.equal(sql("select count(*) from storage.objects"), objects);
  for (const path of Object.values(paths)) {
    assert.equal((await fetch(publicUrl(path))).ok, false);
  }
});

test("no user session can read, list, sign, copy or overwrite files", async () => {
  for (const [name, client] of [
    ["anon", anon],
    ["user", people.user.client],
    ["admin", people.admin.client],
  ]) {
    const bucket = client.storage.from(BUCKET);
    assert.ok(
      (await bucket.createSignedUrl(paths.pdf, 60 * 60 * 24 * 365)).error,
      `${name} sign`,
    );
    assert.ok(
      (await bucket.createSignedUrls([paths.pdf], 60)).data?.every(
        (item) => !item.signedUrl,
      ) ?? true,
      `${name} sign many`,
    );
    assert.ok((await bucket.download(paths.pdf)).error, `${name} download`);
    assert.equal(
      (await bucket.list(ids.pub)).data?.length ?? 0,
      0,
      `${name} list`,
    );
    assert.ok(
      (await bucket.copy(paths.pdf, `${ids.pub}/copy.pdf`)).error,
      `${name} copy`,
    );
    assert.ok(
      (await bucket.move(paths.pdf, `${ids.pub}/move.pdf`)).error,
      `${name} move`,
    );
    assert.ok(
      (await bucket.update(paths.pdf, PDF, { contentType: "application/pdf" }))
        .error,
      `${name} update`,
    );
    assert.ok(
      (
        await bucket.upload(paths.pdf, PDF, {
          upsert: true,
          contentType: "application/pdf",
        })
      ).error,
      `${name} upsert`,
    );
  }
  for (const client of [anon, people.user.client]) {
    assert.ok(
      (
        await client.storage
          .from(BUCKET)
          .upload(`${ids.pub}/x.pdf`, PDF, { contentType: "application/pdf" })
      ).error,
    );
    await client.storage.from(BUCKET).remove([paths.pdf]);
  }
  assert.ok(objectExists(paths.pdf));
});

test("participant gets a fresh 15-minute link only for visible PDF lessons", async () => {
  const response = await coursePdf(ids.pub, ids.pdf, people.user);
  assert.equal(response.status, 302);
  assert.match(response.headers.get("cache-control"), /no-store/);
  const location = new URL(response.headers.get("location"));
  const claims = JSON.parse(
    Buffer.from(location.searchParams.get("token").split(".")[1], "base64url"),
  );
  assert.equal(claims.exp - claims.iat, 15 * 60);
  const file = await fetch(location);
  assert.equal(file.headers.get("content-type"), "application/pdf");
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), PDF);

  const missing = randomUUID();
  for (const person of [people.user, people.admin]) {
    for (const [moduleId, lessonId] of [
      [ids.pub, ids.draftPdf],
      [ids.draft, ids.hiddenPdf],
      [ids.empty, ids.pdf],
      [ids.pub, ids.text],
      [ids.pub, missing],
      ["x", "../../etc"],
    ]) {
      const denied = await coursePdf(
        moduleId,
        encodeURIComponent(lessonId),
        person,
      );
      assert.equal(denied.status, 404);
      assert.equal(denied.headers.get("location"), null);
      assert.match(denied.headers.get("cache-control"), /no-store/);
    }
  }
  assert.equal((await coursePdf(ids.pub, ids.pdf)).status, 401);
});

test("admin preview covers drafts and rejects everyone else", async () => {
  for (const [moduleId, lessonId] of [
    [ids.pub, ids.draftPdf],
    [ids.draft, ids.hiddenPdf],
  ]) {
    assert.equal(
      (await adminPdf(moduleId, lessonId, people.admin)).status,
      302,
    );
    assert.equal((await adminPdf(moduleId, lessonId, people.user)).status, 403);
    assert.equal((await adminPdf(moduleId, lessonId)).status, 401);
  }
});

test("storage enforces link expiry", async () => {
  const { path } = await adminUpload(ids.pub);
  const { data } = await secret.storage.from(BUCKET).createSignedUrl(path, 2);
  const fresh = await fetch(data.signedUrl);
  assert.equal(fresh.status, 200);
  // Caches get the same deadline as the link.
  const { exp } = JSON.parse(
    Buffer.from(
      new URL(data.signedUrl).searchParams.get("token").split(".")[1],
      "base64url",
    ),
  );
  assert.equal(Date.parse(fresh.headers.get("expires")), exp * 1000);
  await new Promise((resolve) => setTimeout(resolve, 3500));
  assert.equal((await fetch(data.signedUrl)).ok, false);
});

test("pages show the same course to user and admin and never contain links or paths", async () => {
  for (const person of [people.user, people.admin]) {
    const html = await (
      await get(`/course/${ids.pub}/${ids.pdf}`, person)
    ).text();
    assert.match(html, new RegExp(`/course/${ids.pub}/${ids.pdf}/pdf`));
    assert.doesNotMatch(html, /SECRET-|token=|lessons_materials|-old\.pdf/);
    assert.match(
      await (await get(`/course/${ids.pub}/${ids.text}`, person)).text(),
      /VISIBLE-TEXT/,
    );
    for (const [moduleId, lessonId] of [
      [ids.empty, ids.draftText],
      [ids.empty, ids.text],
      [ids.draft, ids.hiddenPdf],
    ]) {
      const denied = await (
        await get(`/course/${moduleId}/${lessonId}`, person)
      ).text();
      assert.match(denied, /Nie udało się załadować lekcji/);
      assert.doesNotMatch(denied, /SECRET-|VISIBLE-TEXT/);
    }
    // The first module has only a draft, so "start" skips to the first visible lesson.
    assert.match(
      await (await get("/home", person)).text(),
      new RegExp(`/course/${ids.pub}/${ids.pdf}"`),
    );
  }
});

test("progress counts visible lessons only", async () => {
  for (const id of [ids.pdf, ids.draftPdf, ids.hiddenPdf]) {
    sql(
      `insert into public.user_progress (user_id, lesson_id, completed) values ('${people.user.id}', '${id}', true)`,
    );
  }
  const html = (
    await (await get("/admin/users", people.admin)).text()
  ).replaceAll("<!-- -->", "");
  assert.match(html, />1\/3</);
});

test("admin edits, replaces and removes a PDF; the server owns the path", async () => {
  const original = lesson(ids.pdf, "pdf_path");
  const html = await (
    await get(`/admin/modules/${ids.pub}/lessons/${ids.pdf}/edit`, people.admin)
  ).text();
  assert.match(
    html,
    new RegExp(`/admin/modules/${ids.pub}/lessons/${ids.pdf}/pdf`),
  );
  assert.doesNotMatch(html, /token=/);

  // Saving without a new file ignores any submitted path.
  assert.ok(
    (
      await updatePdf(ids.pdf, {
        title: "Renamed",
        pdf_path: paths.draftPdf,
        pdf_url: "https://elsewhere.test",
      })
    ).redirect,
  );
  assert.equal(lesson(ids.pdf, "title"), "Renamed");
  assert.equal(lesson(ids.pdf, "pdf_path"), original);

  // Malformed upload ids and non-admins are refused.
  assert.equal(
    (await updatePdf(ids.pdf, { pdf_upload_id: "../x" })).redirect,
    null,
  );
  assert.equal(
    (await updatePdf(ids.pdf, { title: "Hacked" }, people.user)).redirect,
    null,
  );
  assert.equal(lesson(ids.pdf, "title"), "Renamed");
  assert.equal(lesson(ids.pdf, "pdf_path"), original);

  // Replacing deletes the previous file and the legacy URL.
  const next = await adminUpload(ids.pub);
  assert.ok(
    (await updatePdf(ids.pdf, { pdf_upload_id: next.uploadId })).redirect,
  );
  assert.equal(lesson(ids.pdf, "pdf_path"), next.path);
  assert.equal(lesson(ids.pdf, "pdf_url"), "");
  assert.equal(objectExists(original), false);
  assert.equal(objectExists(next.path), true);
  assert.equal(
    (
      await fetch(
        (await coursePdf(ids.pub, ids.pdf, people.user)).headers.get(
          "location",
        ),
      )
    ).status,
    200,
  );

  // A failed save deletes the new upload and keeps the current file; a retry works.
  const failed = await adminUpload(ids.pub);
  assert.match(
    (
      await updatePdf(ids.pdf, {
        pdf_upload_id: failed.uploadId,
        status: "invalid",
      })
    ).text,
    /Nie udało się zaktualizować/,
  );
  assert.equal(objectExists(failed.path), false);
  assert.equal(objectExists(next.path), true);
  const retry = await adminUpload(ids.pub);
  assert.ok(
    (await updatePdf(ids.pdf, { pdf_upload_id: retry.uploadId })).redirect,
  );
  assert.equal(objectExists(next.path), false);

  // A file used by another lesson survives cleanup.
  const shared = retry;
  assert.ok(
    (await updatePdf(ids.rootPdf, { pdf_upload_id: shared.uploadId })).redirect,
  );
  assert.ok(
    (await updatePdf(ids.rootPdf, { type: "text", text_content: "x" }))
      .redirect,
  );
  assert.equal(lesson(ids.rootPdf, "pdf_path"), "");
  assert.equal(objectExists(shared.path), true);
  assert.equal(
    (await updatePdf(ids.rootPdf, {})).redirect,
    null,
    "PDF without a file",
  );

  // Create: needs a file, then works; a failed insert cleans up.
  const add = (fields) =>
    callAction(
      "addLessonAction",
      people.admin,
      `/admin/modules/${ids.pub}/lessons/new`,
      {
        moduleId: ids.pub,
        title: "New",
        type: "pdf",
        status: "draft",
        ...fields,
      },
    );
  assert.match((await add({})).text, /Wybierz plik PDF/);
  const orphan = await adminUpload(ids.pub);
  assert.match(
    (await add({ pdf_upload_id: orphan.uploadId, status: "invalid" })).text,
    /Nie udało się dodać/,
  );
  assert.equal(objectExists(orphan.path), false);
  const created = await adminUpload(ids.pub);
  assert.ok((await add({ pdf_upload_id: created.uploadId })).redirect);
  assert.equal(
    sql(
      `select count(*) from public.lessons where pdf_path = '${created.path}' and status = 'draft'`,
    ),
    "1",
  );
});

test("reordering keeps PDF paths", async () => {
  const { data } = await people.admin.client
    .from("lessons")
    .select("id, module_id, title, type, status, order_index")
    .eq("module_id", ids.pub);
  const before = lesson(ids.pdf, "pdf_path");
  const { error } = await people.admin.client
    .from("lessons")
    .upsert(data.map((row) => ({ ...row, order_index: row.order_index + 10 })));
  assert.ifError(error);
  assert.equal(lesson(ids.pdf, "pdf_path"), before);
});

test("access ends immediately after unpublishing, demotion and sign-out", async () => {
  assert.equal((await coursePdf(ids.pub, ids.pdf, people.user)).status, 302);
  sql(`update public.modules set status = 'draft' where id = '${ids.pub}'`);
  assert.equal((await coursePdf(ids.pub, ids.pdf, people.user)).status, 404);
  sql(`update public.modules set status = 'published' where id = '${ids.pub}'`);

  sql(`update public.users set role = 'user' where id = '${people.admin.id}'`);
  assert.equal((await adminPdf(ids.pub, ids.pdf, people.admin)).status, 403);

  await people.user.client.auth.signOut();
  assert.equal((await coursePdf(ids.pub, ids.pdf, people.user)).status, 401);
});
