import assert from 'node:assert/strict'
import { classify } from './semantic.ts'
process.env.SEMANTIC_AI='1'
for(const [kind,input,expected] of [
 ['desk','Which packages require immediate attention?','sla'],
 ['chat','Can I settle digitally?','payment'],
 ['chat','I moved to another apartment','address'],
 ['chat','मुझे किसी से बात करनी है','human'],
 ['chat','எனக்கு வேறு இடத்தில் வேண்டும்','address']
] as const){
 const result=await classify(input,kind)
 assert.equal(result?.intent,expected)
}
console.log('Multilingual semantic checks passed')
