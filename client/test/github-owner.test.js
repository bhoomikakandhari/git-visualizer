import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchGitHubOwner, githubOwnerLink } from '../src/github-owner.js';
const response = (data) => async () => ({ ok: true, json: async () => data });
test('requests only the public account with no credentials and forwards cancellation', async () => {
  const { signal } = new AbortController();
  const profile = await fetchGitHubOwner('demo', { signal, request: (url, params) => {
    assert.equal(url, 'https://api.github.com/users/demo');
    assert.equal(params.signal, signal);
    assert.equal(params.credentials, 'omit');
    assert.equal(params.redirect, 'error');
    return response({ login:'Demo', name:'Demo Team', description:'Open projects', type:'Organization', avatar_url:'https://avatars.githubusercontent.com/u/12?v=4' })();
  } });
  assert.deepEqual(profile, {login:'Demo',name:'Demo Team',type:'Organization',bio:'Open projects',location:'',avatar:'https://avatars.githubusercontent.com/u/12?v=4'});
});
test('unavailable, mismatched and unsupported avatar values safely fall back', async () => {
  assert.equal(await fetchGitHubOwner('demo', {request: async () => ({ok:false,status:403})}), null);
  assert.equal(await fetchGitHubOwner('demo', {request: response({login:'other'})}), null);
  for (const avatar_url of ['http://avatars.githubusercontent.com/x','https://avatars.githubusercontent.com.evil.test/x','https://test@avatars.githubusercontent.com/x','https://avatars.githubusercontent.com:8443/x']) {
    const profile = await fetchGitHubOwner('demo', {request:response({login:'demo',avatar_url})});
    assert.deepEqual(profile, {login:'demo',name:'demo',type:'User',bio:'',location:'',avatar:null});
  }
});
test('uses a fixed GitHub profile origin and never looks up unsafe login inputs', async () => {
  assert.equal(githubOwnerLink('a-b'), 'https://github.com/a-b');
  assert.equal(githubOwnerLink('a/b'), null);
  assert.equal(githubOwnerLink(undefined), null);
  assert.equal(await fetchGitHubOwner('../x', {request:async () => assert.fail('unexpected request')}), null);
});
