<script>
    import Thread from './lib/Thread.svelte';
    export let mainThread;
    export let parentThread;
    export let childThreads;
    // export let mainThread = { _id: 11111111, content: 'main' };
    // export let parentThread = { _id: 22222, content: 'parent' };
    // export let childThreads = [
    //     { _id: 333, content: 'child1' },
    //     { _id: 444, content: 'child2' },
    // ];

    console.log(mainThread);
    console.log(parentThread);
    console.log(childThreads);

    import Input from './lib/Input.svelte';

    async function moveThread(event) {
        const threadId = event.detail._id;
        const res = await fetch('http://localhost:2022/thread/read/'+threadId);
        const threadObj = await res.json();
        mainThread = threadObj.mainThread;
        parentThread = threadObj.parentThread;
        childThreads = threadObj.childThreads;
        history.replaceState({}, '', '/thread/'+threadId);
    }

</script>

<main>
    <h1>무한 댓글창</h1>
    {#if mainThread._id != '012345678901234567890123'}
        <Thread threadData={parentThread} threadType={'parent'} on:threadId={moveThread}/>
    {/if}
    <Thread threadData={mainThread} threadType={'main'} on:threadId={moveThread}/>
    {#each childThreads as childThread}
        <Thread threadData={childThread} threadType={'child'} on:threadId={moveThread}/>
    {/each}
    <Input parentId={mainThread._id}/>
</main>

<style>
    h1 {
        font-weight: bold;
        font-size: 3rem;
        margin: 3rem;
    }

</style>
