<script>
    export let parentId = null;

    async function submit() {
        await fetch('http://localhost:2022/thread/write', {
            method: 'POST',
            headers: {
                'Content-type': 'application/json',
            },
            body: JSON.stringify({
                content: document.getElementById('content').value,
                parentId: parentId,
            }),
        });
        document.getElementById('content').value = '';
        submitEvent();
    }

    import { createEventDispatcher } from 'svelte';

    const dispatch = createEventDispatcher();

    function submitEvent() {
        dispatch('submitted', {});
    }

</script>

<div class="thread-input">
    <textarea id="content" placeholder="내용을 입력하세요." />
    <button on:click={submit}>제출</button>
</div>

<style>
    .thread-input {
        width: 60vw;
        display: flex;
        flex-direction: column;
        margin: 1rem;
    }

    textarea {
        width: 100% !important;
        height: 6.1rem !important;
        resize: none;
        box-sizing: border-box;
        border: .15rem solid black;
        margin-bottom: 1rem;
        padding: .5rem;
        font-size: 1.2rem;
        font-family: LINESeed;
    }

    button {
        width: 100%;
        box-sizing: border-box;
        border: .15rem solid black;
        font-size: 1.2rem;
        font-family: LINESeed;
        padding: .5rem;
        background-color: rgb(255, 230, 230);
        height: 3rem;
        line-height: 2rem;
    }

    button:hover {
        cursor: pointer;
        background-color: rgb(255, 210, 210);
    }

</style>
