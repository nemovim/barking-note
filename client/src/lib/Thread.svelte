<script>
    export let threadData;
    export let threadType;

    import { createEventDispatcher } from 'svelte';

    const dispatch = createEventDispatcher();

    function handleClick() {
        dispatch('threadId', {
            _id: threadData._id,
        });
    }
</script>

<div class="thread-{threadType}" on:click={handleClick} on:keydown={() => {}}>
    <div>
        <p>ID: {threadData._id}</p>
    </div>
    <p>{threadData.content}</p>
</div>

<style>
    p {
        margin: 0;
        text-align: left;
        font-size: 1.2rem;
    }

    div[class^='thread'] {
        border: solid 0.15rem black;
        width: 60vw;
        margin: 1rem;
        background-color: white;
        box-sizing: border-box;
    }

    div[class^='thread'] > div {
        padding: 0.5rem;
    }

    div[class^='thread'] > div > p {
        font-size: 1rem;
    }

    div[class^='thread'] > p {
        padding: 1rem;
    }

    .thread-parent > div {
        background-color: rgb(230, 230, 230);
    }

    .thread-main > div {
        background-color: rgb(230, 255, 230);
    }

    .thread-child > div {
        background-color: rgb(230, 230, 255);
    }
</style>
