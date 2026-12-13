const ALLOWED =
  /^\s*(eslint[\s-]|@ts-|istanbul |v8 |c8 |prettier-|@vitest|@license|@preserve|!|\/ <reference)/;

export const noComments = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: { comment: 'Comments are not allowed. Express intent with names, types or tests.' },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (!ALLOWED.test(comment.value)) {
            context.report({ loc: comment.loc, messageId: 'comment' });
          }
        }
      },
    };
  },
};

export default { rules: { 'no-comments': noComments } };
