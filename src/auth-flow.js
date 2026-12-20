// Auth error translation and new-account validation. No credentials are logged.
export function authErrorMessage(error,operation='login'){
 const code=String(error?.code||'').toLowerCase();
 const raw=String(error?.message||error||'');
 const message=raw.toLowerCase();
 if(['email_exists','user_already_exists','identity_already_exists'].includes(code)||/user already registered|already been registered|already registered|email already exists/.test(message))
  return '這個電子郵件已經註冊過，請直接登入；如果忘記密碼，請選擇「忘記密碼」。';
 if(code==='email_not_confirmed'||/email not confirmed/.test(message))
  return '這個帳號尚未完成電子郵件驗證，請確認驗證信後再登入。';
 if(['invalid_credentials','invalid_grant'].includes(code)||/invalid login credentials|invalid credentials|invalid email or password/.test(message))
  return '電子郵件或密碼不正確，請確認輸入；忘記密碼可使用重設功能。';
 if(['signup_disabled','email_provider_disabled'].includes(code)||/signups? (?:are |is )?disabled/.test(message))
  return '目前暫時無法註冊新帳號，請稍後再試或聯絡管理者。';
 if(code==='weak_password'||/password.*(weak|short|least|length)/.test(message)){
  const min=raw.match(/(?:least|minimum(?: length)?(?: of)?)\s+(\d+)\s*(?:characters?|chars?)/i)?.[1];
  return min?'帳號服務要求密碼至少 '+min+' 個字元。':'帳號服務拒絕此密碼，請依其安全要求設定。';
 }
 if(['otp_expired','invalid_otp','bad_code_verifier'].includes(code)||/token has expired|invalid otp/.test(message))
  return '驗證碼錯誤或已過期，請確認最新郵件或重新寄送。';
 if(code.includes('rate_limit')||/rate limit|too many requests|email rate limit/.test(message))
  return '嘗試次數過多，請稍後再試；請勿連續重複按送出。';
 if(code==='over_request_rate_limit'||code==='over_email_send_rate_limit')
  return '操作過於頻繁，請稍後再試。';
 if(/failed to fetch|networkerror|network request failed|load failed|timed out/.test(message))
  return '無法連線到帳號服務，請確認網路後再試。';
 if(code==='email_address_invalid'||/invalid email/.test(message))
  return '電子郵件格式不正確，請重新輸入。';
 return (operation==='signup'?'註冊':operation==='recover'?'密碼重設':'登入')+'失敗：'+raw;
}
export function validateRegistration(email,password,confirmation){
 const address=String(email||'').trim();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address))throw Error('請輸入有效的電子郵件地址。');
 if(typeof password!=='string'||password.length===0)throw Error('請輸入密碼。');
 if(password!==confirmation)throw Error('兩次輸入的密碼不一致。');
 return {email:address,password};
}
export function isAlreadyRegistered(error){
 return /已經註冊過/.test(authErrorMessage(error,'signup'));
}
