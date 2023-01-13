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
    }
</script>

<main>
    <div>
        <textarea id="content"></textarea>
        <button on:click={submit}>제출</button>
    </div>
</main>