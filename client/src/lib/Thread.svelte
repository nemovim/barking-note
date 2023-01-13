<script>
    export let threadData;

    import { createEventDispatcher } from 'svelte';

    const dispatch = createEventDispatcher();

    function handleClick() {
        dispatch('threadId', {
            _id: threadData._id
        });
    }
</script>

<main>
    <div on:click={handleClick} on:keydown={() => {}}>
        <p>ID: {threadData._id}</p>
        <p>Content: {threadData.content}</p>
    </div>
</main>