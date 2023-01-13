import './app.css';
import App from './App.svelte';

const threadId = location.href.split('/').pop();

if (threadId === 'thread') {
    threadId = '012345678901234567890123';
}

const res = await fetch('http://localhost:2022/thread/read/' + threadId);
const threadObj = await res.json();
console.log(threadObj);

const app = new App({
    target: document.getElementById('app'),
    props: {
        ...threadObj,
    },
});

export default app;
