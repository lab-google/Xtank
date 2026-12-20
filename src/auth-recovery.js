// Recovery credentials are accepted only from an explicit Supabase recovery
// callback. They stay in memory until password submission, never in storage.
export function parseRecoveryCallback(hash){
 const p=new URLSearchParams(String(hash||'').replace(/^#/,''));
 if(p.get('type')!=='recovery')return null;
 if(p.get('error')||p.get('error_code'))return {error:'密碼重設連結無效或已過期，請重新寄送。'};
 const token=p.get('access_token');
 if(!token||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+$/.test(token))return {error:'密碼重設連結缺少有效驗證資料。'};
 return {token};
}
export function validateRecoveryPasswords(password,confirmation){
 if(typeof password!=='string'||password.length===0)throw Error('請輸入新密碼。');
 if(password!==confirmation)throw Error('兩次輸入的密碼不一致');
 return password;
}

export function validateRecoveryCode(code){
 if(typeof code!=='string'||!/^\d{6}$/.test(code))throw Error('請輸入 6 位數驗證碼。');
 return code;
}
export async function requestRecoveryCode(rest,email,redirect){
 return rest('/auth/v1/recover?redirect_to='+encodeURIComponent(redirect),{body:{email}});
}
export async function verifyRecoveryCode(rest,email,code){
 const data=await rest('/auth/v1/verify',{body:{email,token:validateRecoveryCode(code),type:'recovery'}});
 if(!data?.access_token||typeof data.access_token!=='string')throw Error('未取得有效驗證資料，請重新寄送。');
 return data.access_token;
}
