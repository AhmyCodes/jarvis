# Authorization code binding

[Desktop OAuth](https://developers.google.com/identity/protocols/oauth2/native-app) uses a random verifier. A browser receives its hash and a fresh state value. src/read.ts validates state and exchanges the code with the original verifier. src/main.ts stores the refresh token in Keychain. Desktop secrets alone cannot authenticate a distributed client. Short-lived testing authorization adds reconnect work.

Exercise: simulate HTTP 401 in test.ts. Why distinguish reauthorization from retryable network errors? What does state protect that PKCE alone does not?
