<script>
    export let threadData;
    function aa () {
        alert('hello!');
    }
</script>

<main>
    <div on:click={aa} on:keydown={() => {}}>
        <p>ID: {threadData._id}</p>
        <p>Content: {threadData.content}</p>
    </div>
</main>