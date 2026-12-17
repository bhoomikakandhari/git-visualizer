import test from 'node:test';
import { Buffer } from 'node:buffer';
import assert from 'node:assert/strict';
import { fileSnapshotTarget, fetchCommitAuthor, fetchFileSnapshot } from '../src/github-replay.js';

const sha = '0123456789abcdef0123456789abcdef01234567';
const target = fileSnapshotTarget('octocat', 'sample', sha, 'src/My file #1.js');
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

test('links to an immutable GitHub ref with the filename escaped per segment', () => {
  assert.equal(target.api, `https://api.github.com/repos/octocat/sample/contents/src/My%20file%20%231.js?ref=${sha}`);
  assert.equal(target.web, `https://github.com/octocat/sample/blob/${sha}/src/My%20file%20%231.js`);
  for (const path of ['../test','src//a','src/./a','/root','back\\slash']) {
    assert.equal(fileSnapshotTarget('octocat','sample',sha,path), null);
  }
  assert.equal(fileSnapshotTarget('octocat','sample','HEAD','file.js'), null);
});

test('renders text including non-ASCII literally as data', async () => {
  const text = '<div>literal source</div>\nनमस्ते';
  const got = await fetchFileSnapshot(target, {
    request: async (url, opts) => {
      assert.equal(url, target.api);
      assert.equal(opts.credentials, 'omit');
      return json({type:'file',encoding:'base64',size:Buffer.byteLength(text),content:Buffer.from(text).toString('base64')});
    },
  });
  assert.deepEqual(got, {kind:'text',text});
});

test('preserves missing/rate-limit states and rejects large or binary content', async () => {
  for (const [code, kind] of [[404,'missing'],[429,'rate-limited'],[503,'unavailable']]) {
    assert.deepEqual(await fetchFileSnapshot(target,{request:async () => json({},code)}), {kind});
  }
  for (const [response, kind] of [
    [{type:'file',encoding:'base64',size:1000000,content:''},'too-large'],
    [{type:'file',encoding:'base64',size:1,content:'AA=='},'not-text'],
    [{type:'dir'},'not-text'],
    [{type:'file',encoding:'base64',size:1,content:'A'.repeat(190 * 1024)},'too-large'],
  ]) {
    assert.deepEqual(await fetchFileSnapshot(target,{request:async () => json(response)}), {kind});
  }
});

test('only uses GitHub-associated identities for the exact commit', async () => {
  const account = {login:'dev',avatar_url:'https://avatars.githubusercontent.com/u/1?v=4'};
  const request = async (url) => {
    assert.equal(url,`https://api.github.com/repos/octocat/sample/commits/${sha}`);
    return json({sha,author:account});
  };
  assert.deepEqual(await fetchCommitAuthor('octocat','sample',sha,{request}), {login:'dev',avatar:account.avatar_url,link:'https://github.com/dev'});
  assert.equal(await fetchCommitAuthor('octocat','sample',sha,{request:async () => json({sha,author:null})}), null);
  assert.equal(await fetchCommitAuthor('octocat','sample',sha,{request:async () => json({sha:'x',author:account})}), null);
  const untrusted = await fetchCommitAuthor('octocat','sample',sha,{request:async () => json({sha,author:{...account,avatar_url:'https://evil.test/u/1'}})});
  assert.equal(untrusted.avatar, null);
});
