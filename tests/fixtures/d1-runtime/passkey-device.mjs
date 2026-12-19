// Synthetic authenticator for exercising the real verifier. Never ship to browsers.
import {createHash,createSign,generateKeyPairSync,randomBytes} from 'node:crypto';
import {Buffer} from 'node:buffer';
import {encodeCBOR} from '@levischuck/tiny-cbor';
const to64 = x => Buffer.from(x).toString('base64url');
const decode = x => Buffer.from(x,'base64url');
const sha = x => createHash('sha256').update(x).digest();
const client = (type,challenge,origin) => Buffer.from(JSON.stringify({type,challenge,origin,crossOrigin:false}));

export function fixtureDevice() {
  const id=randomBytes(32), base={id:to64(id),rawId:to64(id),type:'public-key',clientExtensionResults:{}};
  const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
  const {x,y}=publicKey.export({format:'jwk'});
  const cose=Buffer.from(encodeCBOR(new Map([[1,2],[3,-7],[-1,1],[-2,decode(x)],[-3,decode(y)]])));
  return {
    enroll(options,origin) {
      const len=Buffer.alloc(2);len.writeUInt16BE(id.length);
      const authData=Buffer.concat([sha(options.rp.id),Buffer.from([0x45]),Buffer.alloc(4),
        Buffer.alloc(16),len,id,cose]);
      const att = encodeCBOR(new Map([['fmt','none'],['attStmt',new Map()],['authData',authData]]));
      return {...base,response:{clientDataJSON:to64(client('webauthn.create',options.challenge,origin)),
        attestationObject:to64(att),transports:['internal']}};
    },
    sign(options,origin,userId,{counter=0,verified=true,clientOrigin=origin}={}) {
      const c=client('webauthn.get',options.challenge,clientOrigin);
      const n=Buffer.alloc(4);n.writeUInt32BE(counter);
      const auth=Buffer.concat([sha(options.rpId),Buffer.of(verified?5:1),n]);
      const signature=createSign('sha256').update(Buffer.concat([auth,sha(c)])).sign(privateKey);
      return {...base,response:{clientDataJSON:to64(c),authenticatorData:to64(auth),
        signature:to64(signature),userHandle:to64(Buffer.from(userId))}};
    }
  };
}
