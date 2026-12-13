import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bowlSong } from './bowls.js';

test('every three-verse melody can be answered with the three bowls',()=>{
  const melodies=new Set();
  for(let id=0;id<64;id++){
    let seed=id;
    const song=bowlSong(()=>{
      const next=seed%4;seed=Math.floor(seed/4);
      return next/4;
    });
    const heard=[];
    for(let verse=0;verse<3;verse++){
      heard.push(song.line.join(''));
      assert.equal(song.verse,verse);
      assert.equal(song.beat,0);
      assert.equal(song.line.length,verse+3);
      for(const note of song.line){
        assert.ok([0,1,2].includes(note));
        assert.ok(song.hit(note));
      }
      assert.ok(song.answered);
      assert.equal(song.hit(song.line.at(-1)),false);
      song.advance();
    }
    assert.ok(song.done);
    assert.equal(song.hit(0),false);
    song.advance();
    assert.equal(song.verse,3);
    melodies.add(heard.join('-'));
  }
  assert.equal(melodies.size,64);
});

test('a wrong pitch keeps the correct prefix, no advance until the last beat',()=>{
  const song=bowlSong(()=>.4);
  song.hit(song.line[0]);
  const expected=song.line[1];
  for(const wrong of [(expected+1)%3,(expected+2)%3,null,undefined,'0',-1,3]){
    assert.equal(song.hit(wrong),false);
    song.advance();
    assert.equal(song.beat,1);
    assert.equal(song.verse,0);
    assert.equal(song.line[1],expected);
  }
  assert.ok(song.hit(expected));
  assert.equal(song.beat,2);
});

test('a replay changes all three verses, resets progress and preserves independent games',()=>{
  const song=bowlSong(()=>0),other=bowlSong(()=>0);
  let previous=[];
  for(let run=0;run<100;run++){
    for(let verse=0;verse<3;verse++){
      const line=song.line;
      assert.notDeepEqual(line,previous[verse]);
      previous[verse]=line;
      for(const note of line)song.hit(note);
      song.advance();
    }
    assert.ok(song.done);
    song.deal();
    assert.equal(song.done,false);
    assert.equal(song.beat,0);
    assert.equal(song.verse,0);
  }
  assert.equal(other.verse,0);
  assert.equal(other.beat,0);
  assert.deepEqual(other.line,[0,1,2]);
});
