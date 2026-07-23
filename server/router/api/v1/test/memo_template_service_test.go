package test

import (
	"context"
	"fmt"
	"testing"

	"github.com/stretchr/testify/require"
	"google.golang.org/protobuf/types/known/fieldmaskpb"

	v1pb "github.com/usememos/memos/proto/gen/api/v1"
)

func TestMemoTemplateCRUD(t *testing.T) {
	ctx := context.Background()
	ts := NewTestService(t)
	defer ts.Cleanup()

	user, err := ts.CreateRegularUser(ctx, "templateuser")
	require.NoError(t, err)
	userCtx := ts.CreateUserContext(ctx, user.ID)
	parent := fmt.Sprintf("users/%s", user.Username)

	listResp, err := ts.Service.ListMemoTemplates(userCtx, &v1pb.ListMemoTemplatesRequest{Parent: parent})
	require.NoError(t, err)
	require.Empty(t, listResp.MemoTemplates)

	created, err := ts.Service.CreateMemoTemplate(userCtx, &v1pb.CreateMemoTemplateRequest{
		Parent: parent,
		MemoTemplate: &v1pb.MemoTemplate{
			Title:   "今日任务",
			Content: "## {{date}}\n\n- [ ] \n\n#work #todo",
		},
	})
	require.NoError(t, err)
	require.Contains(t, created.Name, fmt.Sprintf("users/%s/memoTemplates/", user.Username))
	require.Equal(t, "今日任务", created.Title)
	require.Equal(t, "## {{date}}\n\n- [ ] \n\n#work #todo", created.Content)

	got, err := ts.Service.GetMemoTemplate(userCtx, &v1pb.GetMemoTemplateRequest{Name: created.Name})
	require.NoError(t, err)
	require.Equal(t, created.Name, got.Name)
	require.Equal(t, "今日任务", got.Title)

	updated, err := ts.Service.UpdateMemoTemplate(userCtx, &v1pb.UpdateMemoTemplateRequest{
		MemoTemplate: &v1pb.MemoTemplate{
			Name:    created.Name,
			Title:   "工作记录",
			Content: "## {{date}}\n\n记录：\n\n#work",
		},
		UpdateMask: &fieldmaskpb.FieldMask{Paths: []string{"title", "content"}},
	})
	require.NoError(t, err)
	require.Equal(t, "工作记录", updated.Title)
	require.Equal(t, "## {{date}}\n\n记录：\n\n#work", updated.Content)

	listResp, err = ts.Service.ListMemoTemplates(userCtx, &v1pb.ListMemoTemplatesRequest{Parent: parent})
	require.NoError(t, err)
	require.Len(t, listResp.MemoTemplates, 1)
	require.Equal(t, "工作记录", listResp.MemoTemplates[0].Title)

	_, err = ts.Service.DeleteMemoTemplate(userCtx, &v1pb.DeleteMemoTemplateRequest{Name: created.Name})
	require.NoError(t, err)

	listResp, err = ts.Service.ListMemoTemplates(userCtx, &v1pb.ListMemoTemplatesRequest{Parent: parent})
	require.NoError(t, err)
	require.Empty(t, listResp.MemoTemplates)
}

func TestMemoTemplatePermissionsAndValidation(t *testing.T) {
	ctx := context.Background()
	ts := NewTestService(t)
	defer ts.Cleanup()

	user1, err := ts.CreateRegularUser(ctx, "templateuser1")
	require.NoError(t, err)
	user2, err := ts.CreateRegularUser(ctx, "templateuser2")
	require.NoError(t, err)

	user1Ctx := ts.CreateUserContext(ctx, user1.ID)
	user2Ctx := ts.CreateUserContext(ctx, user2.ID)
	user1Parent := fmt.Sprintf("users/%s", user1.Username)
	user2Parent := fmt.Sprintf("users/%s", user2.Username)

	_, err = ts.Service.CreateMemoTemplate(user1Ctx, &v1pb.CreateMemoTemplateRequest{
		Parent:       user1Parent,
		MemoTemplate: &v1pb.MemoTemplate{Content: "missing title"},
	})
	require.Error(t, err)
	require.Contains(t, err.Error(), "title is required")

	_, err = ts.Service.CreateMemoTemplate(user1Ctx, &v1pb.CreateMemoTemplateRequest{
		Parent:       user1Parent,
		MemoTemplate: &v1pb.MemoTemplate{Title: "Missing content"},
	})
	require.Error(t, err)
	require.Contains(t, err.Error(), "content is required")

	_, err = ts.Service.CreateMemoTemplate(user1Ctx, &v1pb.CreateMemoTemplateRequest{
		Parent: user2Parent,
		MemoTemplate: &v1pb.MemoTemplate{
			Title:   "Forbidden",
			Content: "forbidden",
		},
	})
	require.Error(t, err)
	require.Contains(t, err.Error(), "permission denied")

	created, err := ts.Service.CreateMemoTemplate(user1Ctx, &v1pb.CreateMemoTemplateRequest{
		Parent: user1Parent,
		MemoTemplate: &v1pb.MemoTemplate{
			Title:   "Private template",
			Content: "content",
		},
	})
	require.NoError(t, err)

	_, err = ts.Service.GetMemoTemplate(user2Ctx, &v1pb.GetMemoTemplateRequest{Name: created.Name})
	require.Error(t, err)
	require.Contains(t, err.Error(), "permission denied")
}

func TestMemoTemplateDefaultSelection(t *testing.T) {
	ctx := context.Background()
	ts := NewTestService(t)
	defer ts.Cleanup()

	user, err := ts.CreateRegularUser(ctx, "templatedefaultuser")
	require.NoError(t, err)
	userCtx := ts.CreateUserContext(ctx, user.ID)
	parent := fmt.Sprintf("users/%s", user.Username)

	created, err := ts.Service.CreateMemoTemplate(userCtx, &v1pb.CreateMemoTemplateRequest{
		Parent: parent,
		MemoTemplate: &v1pb.MemoTemplate{
			Title:   "工作记录",
			Content: "## {{date}}\n\n记录：",
		},
	})
	require.NoError(t, err)
	require.False(t, created.IsDefault)

	updated, err := ts.Service.UpdateMemoTemplate(userCtx, &v1pb.UpdateMemoTemplateRequest{
		MemoTemplate: &v1pb.MemoTemplate{
			Name:      created.Name,
			IsDefault: true,
		},
		UpdateMask: &fieldmaskpb.FieldMask{Paths: []string{"is_default"}},
	})
	require.NoError(t, err)
	require.True(t, updated.IsDefault)

	got, err := ts.Service.GetMemoTemplate(userCtx, &v1pb.GetMemoTemplateRequest{Name: created.Name})
	require.NoError(t, err)
	require.True(t, got.IsDefault)

	listResp, err := ts.Service.ListMemoTemplates(userCtx, &v1pb.ListMemoTemplatesRequest{Parent: parent})
	require.NoError(t, err)
	require.Len(t, listResp.MemoTemplates, 1)
	require.True(t, listResp.MemoTemplates[0].IsDefault)

	_, err = ts.Service.DeleteMemoTemplate(userCtx, &v1pb.DeleteMemoTemplateRequest{Name: created.Name})
	require.NoError(t, err)

	listResp, err = ts.Service.ListMemoTemplates(userCtx, &v1pb.ListMemoTemplatesRequest{Parent: parent})
	require.NoError(t, err)
	require.Empty(t, listResp.MemoTemplates)
}
